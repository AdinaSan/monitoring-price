"""Хранилище выбранного пользователем языка (Redis)."""

from typing import Protocol

from redis.asyncio import Redis

from app.config.constants import LANGUAGE_REDIS_KEY_PREFIX, Language


class LanguageStore(Protocol):
    """Читает и сохраняет выбор языка по telegram_id."""

    async def get(self, telegram_id: int) -> str | None: ...

    async def set(self, telegram_id: int, language: Language) -> None: ...


class RedisLanguageStore:
    """Реализация `LanguageStore` на Redis: ключ `bot:lang:<telegram_id>`, без срока жизни."""

    def __init__(self, redis: Redis) -> None:
        self._redis = redis

    @staticmethod
    def _key(telegram_id: int) -> str:
        return f"{LANGUAGE_REDIS_KEY_PREFIX}:{telegram_id}"

    async def get(self, telegram_id: int) -> str | None:
        value: str | bytes | None = await self._redis.get(self._key(telegram_id))
        return value.decode() if isinstance(value, bytes) else value

    async def set(self, telegram_id: int, language: Language) -> None:
        await self._redis.set(self._key(telegram_id), language.value)
