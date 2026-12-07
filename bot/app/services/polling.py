"""Режим long polling (разработка)."""

from aiogram import Bot, Dispatcher


async def run_polling(bot: Bot, dispatcher: Dispatcher) -> None:
    """Снимает webhook и опрашивает Telegram; SIGINT/SIGTERM завершают цикл штатно."""
    await bot.delete_webhook(drop_pending_updates=False)
    await dispatcher.start_polling(bot, allowed_updates=dispatcher.resolve_used_update_types())
