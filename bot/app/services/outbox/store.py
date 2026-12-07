"""Redis Streams: группа, чтение, ACK, dead-letter, идемпотентность и счётчик попыток."""

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

from redis.asyncio import Redis
from redis.exceptions import ResponseError

from app.config.constants import OUTBOX_DEAD_STREAM_MAXLEN
from app.config.outbox import OutboxSettings

BUSYGROUP = "BUSYGROUP"
START_OF_STREAM = "0"
NEW_MESSAGES = ">"
AUTOCLAIM_START = "0-0"

type Fields = dict[str, str]


@dataclass(frozen=True, slots=True)
class StreamEntry:
    """Запись потока: id в потоке и сырые поля."""

    entry_id: str
    fields: Fields


def _entries(raw: list[tuple[str, Fields | None]]) -> list[StreamEntry]:
    return [StreamEntry(i, f) for i, f in raw if f is not None]


class OutboxStore:
    """Тонкая обёртка над Redis (клиент с `decode_responses=True`)."""

    def __init__(self, redis: Redis, settings: OutboxSettings) -> None:
        self._redis = redis
        self._s = settings

    async def ensure_group(self) -> None:
        """Создаёт группу (MKSTREAM) с начала потока: записи до старта бота не теряются."""
        try:
            await self._redis.xgroup_create(
                self._s.bot_outbox_stream,
                self._s.bot_outbox_group,
                id=START_OF_STREAM,
                mkstream=True,
            )
        except ResponseError as exc:
            if BUSYGROUP not in str(exc):
                raise

    async def read_new(self, count: int) -> list[StreamEntry]:
        """До `count` новых записей (`>`), блокируется на `block_ms`."""
        return await self._read(NEW_MESSAGES, count, block=self._s.bot_outbox_block_ms)

    async def read_own_pending(self) -> list[StreamEntry]:
        """Свои недоставленные записи (PEL этого потребителя) — после перезапуска."""
        return await self._read(START_OF_STREAM, self._s.bot_outbox_batch_size, block=None)

    async def _read(self, start: str, count: int, block: int | None) -> list[StreamEntry]:
        result: Any = await self._redis.xreadgroup(
            self._s.bot_outbox_group,
            self._s.bot_outbox_consumer,
            {self._s.bot_outbox_stream: start},
            count=count,
            block=block,
        )
        return [e for _, items in result or [] for e in _entries(items)]

    async def autoclaim(self, start_id: str = AUTOCLAIM_START) -> tuple[str, list[StreamEntry]]:
        """Забирает записи, простаивающие в PEL дольше `reclaim_idle_ms`; возвращает курсор и их."""
        result: Any = await self._redis.xautoclaim(
            self._s.bot_outbox_stream,
            self._s.bot_outbox_group,
            self._s.bot_outbox_consumer,
            min_idle_time=self._s.bot_outbox_reclaim_idle_ms,
            start_id=start_id,
            count=self._s.bot_outbox_batch_size,
        )
        return str(result[0]), _entries(result[1])

    async def ack(self, entry_id: str) -> None:
        await self._redis.xack(self._s.bot_outbox_stream, self._s.bot_outbox_group, entry_id)

    async def dead_letter(
        self, fields: Fields, reason: str, attempts: int, detail: str = ""
    ) -> None:
        """Копия записи с причиной и числом попыток в `pm:bot:outbox:dead`."""
        dead: dict[Any, Any] = {  # redis-py: поля xadd — invariant-словарь
            **fields,
            "reason": reason,
            "attempts": str(attempts),
            "failed_at": datetime.now(UTC).isoformat(),
        }
        if detail:
            dead["error"] = detail
        await self._redis.xadd(
            self._s.bot_outbox_dead_stream,
            dead,
            maxlen=OUTBOX_DEAD_STREAM_MAXLEN,
            approximate=True,
        )

    def _key(self, kind: str, event_id: str) -> str:
        return f"{self._s.bot_outbox_stream}:{kind}:{event_id}"

    async def is_done(self, event_id: str) -> bool:
        return bool(await self._redis.exists(self._key("done", event_id)))

    async def mark_done(self, event_id: str) -> None:
        """Запоминает доставленный `id` (SET с TTL)."""
        await self._redis.set(
            self._key("done", event_id), "1", ex=self._s.bot_outbox_idempotency_ttl_seconds
        )

    async def attempts(self, event_id: str) -> int:
        return int(await self._redis.get(self._key("attempts", event_id)) or 0)

    async def add_attempt(self, event_id: str) -> int:
        """Увеличивает счётчик неудачных попыток; живёт столько же, сколько идемпотентность."""
        key = self._key("attempts", event_id)
        count = int(await self._redis.incr(key))
        await self._redis.expire(key, self._s.bot_outbox_idempotency_ttl_seconds)
        return count
