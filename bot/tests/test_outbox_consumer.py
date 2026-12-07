"""Цикл потребителя: группа, чтение, reclaim чужих записей, остановка."""

import asyncio
from collections.abc import Awaitable, Callable

from outbox_support import Harness, add_event

from app.services.outbox.consumer import OutboxConsumer

WAIT_SECONDS = 3.0


def make_consumer(h: Harness) -> OutboxConsumer:
    return OutboxConsumer(h.store, h.processor, h.cfg, h.stop)


async def wait_for(condition: Callable[[], Awaitable[bool]]) -> None:
    async with asyncio.timeout(WAIT_SECONDS):
        while not await condition():  # noqa: ASYNC110 - опрос состояния Redis
            await asyncio.sleep(0.01)


async def test_consumer_delivers_and_stops_gracefully() -> None:
    h = Harness()
    consumer = make_consumer(h)
    task = asyncio.create_task(consumer.run())
    await asyncio.sleep(0.05)  # группа создана, поток пуст
    for i in range(3):
        await add_event(h.redis, h.cfg.bot_outbox_stream, event_id=f"e{i}")

    async def delivered() -> bool:
        return h.bot.send_message.await_count == 3 and await h.pending() == 0

    await wait_for(delivered)
    h.stop.set()
    await asyncio.wait_for(task, timeout=3)


async def test_group_created_with_existing_entries_and_idempotent() -> None:
    h = Harness()
    await add_event(h.redis, h.cfg.bot_outbox_stream, event_id="before-start")
    await h.store.ensure_group()
    await h.store.ensure_group()  # BUSYGROUP не ошибка
    consumer = make_consumer(h)
    task = asyncio.create_task(consumer.run())

    async def delivered() -> bool:
        return h.bot.send_message.await_count == 1

    await wait_for(delivered)
    h.stop.set()
    await asyncio.wait_for(task, timeout=3)


async def test_reclaims_entries_of_dead_consumer() -> None:
    h = Harness()
    await h.store.ensure_group()
    await add_event(h.redis, h.cfg.bot_outbox_stream, event_id="orphan")
    # «упавшая» реплика прочитала запись и не подтвердила
    await h.redis.xreadgroup(
        h.cfg.bot_outbox_group, "dead-consumer", {h.cfg.bot_outbox_stream: ">"}, count=1
    )
    assert await h.pending() == 1
    await asyncio.sleep(0.03)

    assert await make_consumer(h).reclaim() == 1
    await asyncio.sleep(0.05)

    h.bot.send_message.assert_awaited_once()
    assert await h.pending() == 0


async def test_own_pending_entries_are_processed_on_start() -> None:
    h = Harness()
    await h.store.ensure_group()
    await add_event(h.redis, h.cfg.bot_outbox_stream, event_id="mine")
    await h.store.read_new(1)  # прочитано этим же потребителем до «рестарта»
    consumer = make_consumer(h)
    task = asyncio.create_task(consumer.run())

    async def delivered() -> bool:
        return h.bot.send_message.await_count == 1 and await h.pending() == 0

    await wait_for(delivered)
    h.stop.set()
    await asyncio.wait_for(task, timeout=3)


async def test_crash_after_send_does_not_duplicate() -> None:
    """Отправлено, id запомнен, ACK не успели: при reclaim повторной отправки нет."""
    h = Harness()
    await h.store.ensure_group()
    await add_event(h.redis, h.cfg.bot_outbox_stream, event_id="sent")
    await h.store.read_new(1)
    await h.store.mark_done("sent")
    await asyncio.sleep(0.03)

    await make_consumer(h).reclaim()
    await asyncio.sleep(0.05)

    h.bot.send_message.assert_not_awaited()
    assert await h.pending() == 0
