"""Режим webhook (прод): aiohttp-сервер, проверка секрета, health-эндпоинт."""

import asyncio
import signal

import structlog
from aiogram import Bot, Dispatcher
from aiogram.webhook.aiohttp_server import SimpleRequestHandler, setup_application
from aiohttp import web

from app.config import Settings

log = structlog.get_logger(__name__)


def build_web_app(bot: Bot, dispatcher: Dispatcher, settings: Settings) -> web.Application:
    """Приложение с POST-маршрутом webhook (секрет в `X-Telegram-Bot-Api-Secret-Token`) и health."""
    secret = settings.webhook_secret.get_secret_value() if settings.webhook_secret else None
    app = web.Application()
    handler = SimpleRequestHandler(
        dispatcher=dispatcher, bot=bot, secret_token=secret, handle_in_background=False
    )
    handler.register(app, path=settings.webhook_path)
    app.router.add_get(settings.health_path, _health)
    setup_application(app, dispatcher, bot=bot)
    return app


async def _health(_: web.Request) -> web.Response:
    return web.json_response({"status": "ok"})


async def run_webhook(bot: Bot, dispatcher: Dispatcher, settings: Settings) -> None:
    """Регистрирует webhook, поднимает сервер и ждёт SIGINT/SIGTERM для корректной остановки."""
    app = build_web_app(bot, dispatcher, settings)
    runner = web.AppRunner(app, shutdown_timeout=settings.shutdown_timeout_seconds)
    await runner.setup()
    await web.TCPSite(runner, settings.webhook_host, settings.webhook_port).start()
    secret = settings.webhook_secret.get_secret_value() if settings.webhook_secret else None
    await bot.set_webhook(
        settings.webhook_url,
        secret_token=secret,
        allowed_updates=dispatcher.resolve_used_update_types(),
    )
    log.info("webhook_started", port=settings.webhook_port, path=settings.webhook_path)

    stop = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, stop.set)
    try:
        await stop.wait()
    finally:
        log.info("webhook_stopping")
        await runner.cleanup()
