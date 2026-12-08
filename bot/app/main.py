"""Сборка и запуск бота."""

import structlog
from aiogram import Bot, Dispatcher
from aiogram.fsm.storage.base import BaseStorage
from aiogram.fsm.storage.redis import RedisStorage
from redis.asyncio import Redis

from app.clients import BackendClient
from app.config import BotMode, Settings, get_settings
from app.handlers import build_root_router
from app.log import SERVICE_NAME, setup_logging
from app.middlewares.i18n import I18nMiddleware
from app.services.heartbeat import HeartbeatRunner
from app.services.language_store import LanguageStore, RedisLanguageStore
from app.services.liveness import LivenessRunner
from app.services.menu_button import setup_menu_button
from app.services.outbox import build_outbox_runner
from app.services.polling import run_polling
from app.services.sentry import init_sentry
from app.services.stranger_store import RedisStrangerStore, StrangerStore
from app.services.webhook import run_webhook

log = structlog.get_logger(__name__)


def build_dispatcher(
    settings: Settings,
    language_store: LanguageStore,
    backend: BackendClient,
    stranger_store: StrangerStore,
    storage: BaseStorage,
) -> Dispatcher:
    """Диспетчер с FSM-хранилищем, middleware языка, роутерами и зависимостями хендлеров."""
    dispatcher = Dispatcher(
        storage=storage,
        language_store=language_store,
        backend=backend,
        stranger_store=stranger_store,
        settings=settings,
    )
    dispatcher.update.outer_middleware(I18nMiddleware(language_store, settings.default_language))
    dispatcher.include_router(build_root_router())
    return dispatcher


async def run(settings: Settings) -> None:
    """Запускает бота в режиме из конфига и освобождает ресурсы при остановке."""
    bot = Bot(token=settings.bot_token.get_secret_value())
    redis: Redis = Redis.from_url(settings.redis_url)
    outbox_redis: Redis = Redis.from_url(
        settings.redis_url,
        decode_responses=True,
        socket_timeout=settings.outbox.bot_outbox_socket_timeout_seconds,
    )
    backend = BackendClient(
        str(settings.backend_api_url),
        settings.backend_service_token.get_secret_value(),
        timeout=settings.backend_timeout_seconds,
        max_retries=settings.backend_max_retries,
        retry_backoff=settings.backend_retry_backoff_seconds,
    )
    dispatcher = build_dispatcher(
        settings,
        RedisLanguageStore(redis),
        backend,
        RedisStrangerStore(redis, settings.stranger_reply_ttl_seconds),
        RedisStorage(redis, state_ttl=settings.fsm_ttl_seconds, data_ttl=settings.fsm_ttl_seconds),
    )
    outbox = build_outbox_runner(settings, bot, outbox_redis, backend)
    heartbeat = HeartbeatRunner(backend, settings.bot_heartbeat_interval_seconds)
    liveness = LivenessRunner(settings.liveness_file, settings.liveness_interval_seconds)
    try:
        await setup_menu_button(bot, str(settings.mini_app_url), settings.default_language)
        log.info("bot_starting", mode=settings.bot_mode.value)
        heartbeat.start()
        liveness.start()
        if settings.outbox.bot_outbox_enabled:
            outbox.start()
        if settings.bot_mode is BotMode.WEBHOOK:
            await run_webhook(bot, dispatcher, settings)
        else:
            await run_polling(bot, dispatcher)
    finally:
        await liveness.stop()
        await heartbeat.stop()
        await outbox.stop()
        await backend.aclose()
        await outbox_redis.aclose()
        await redis.aclose()
        await bot.session.close()
        log.info("bot_stopped")


def main() -> None:
    """Точка входа `python -m app`."""
    import asyncio

    settings = get_settings()
    sentry_enabled = init_sentry(settings, SERVICE_NAME)
    setup_logging(settings, sentry_enabled=sentry_enabled)
    log.info("sentry", enabled=sentry_enabled)
    asyncio.run(run(settings))
