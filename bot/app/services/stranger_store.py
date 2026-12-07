"""Память «постороннему уже ответили» (Q-25): Redis с TTL, не процесс."""

from typing import Protocol

from redis.asyncio import Redis

from app.config.constants import STRANGER_REDIS_KEY_PREFIX


class StrangerStore(Protocol):
    """Отмечает, что посторонний уже получил ответ «только по приглашению»."""

    async def claim_first_reply(self, telegram_id: int) -> bool:
        """True, если ответ ещё не отправляли (и теперь отмечено); False — молчим."""
        ...


class RedisStrangerStore:
    """Реализация на Redis: `SET bot:stranger:<id> 1 NX EX <ttl>` — атомарно, без гонок."""

    def __init__(self, redis: Redis, ttl_seconds: int) -> None:
        self._redis = redis
        self._ttl = ttl_seconds

    async def claim_first_reply(self, telegram_id: int) -> bool:
        key = f"{STRANGER_REDIS_KEY_PREFIX}:{telegram_id}"
        return bool(await self._redis.set(key, "1", nx=True, ex=self._ttl))
