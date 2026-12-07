from unittest.mock import AsyncMock, MagicMock

from aiogram import Bot, Dispatcher
from aiohttp.test_utils import TestClient, TestServer

from app.config import Settings
from app.config.constants import WEBHOOK_SECRET_HEADER
from app.services.webhook import build_web_app

SECRET = "s3cret_Token-1"


def make_settings() -> Settings:
    return Settings(
        _env_file=None,
        bot_token="123:abc",
        bot_mode="webhook",
        webhook_base_url="https://bot.example.com",
        webhook_secret=SECRET,
        backend_api_url="http://backend/api/v1",
        backend_service_token="svc",
        mini_app_url="https://app.example.com",
    )  # type: ignore[call-arg]


async def make_client() -> TestClient:  # type: ignore[type-arg]
    bot = MagicMock(spec=Bot)
    bot.session = AsyncMock()
    app = build_web_app(bot, Dispatcher(), make_settings())
    client = TestClient(TestServer(app))
    await client.start_server()
    return client


async def test_health_endpoint() -> None:
    client = await make_client()
    try:
        response = await client.get("/health")
        assert response.status == 200
        assert await response.json() == {"status": "ok"}
    finally:
        await client.close()


async def test_webhook_rejects_wrong_or_missing_secret() -> None:
    client = await make_client()
    try:
        missing = await client.post("/telegram/webhook", json={"update_id": 1})
        wrong = await client.post(
            "/telegram/webhook", json={"update_id": 1}, headers={WEBHOOK_SECRET_HEADER: "nope"}
        )
        assert missing.status == 401
        assert wrong.status == 401
    finally:
        await client.close()
