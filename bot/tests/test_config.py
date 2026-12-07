from typing import Any

import pytest
from pydantic import ValidationError

from app.config import BotMode, Settings
from app.config.constants import Language

BASE: dict[str, Any] = {
    "bot_token": "123:abc",
    "backend_api_url": "http://backend:3000/api/v1",
    "backend_service_token": "svc",
    "mini_app_url": "https://app.example.com",
}


def make(**overrides: Any) -> Settings:
    return Settings(_env_file=None, **{**BASE, **overrides})


def test_defaults() -> None:
    s = make()
    assert s.bot_mode is BotMode.POLLING
    assert s.default_language is Language.RU
    assert s.backend_max_retries == 2
    assert s.bot_token.get_secret_value() == "123:abc"
    assert "123:abc" not in repr(s)


def test_reads_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for key, value in {k.upper(): str(v) for k, v in BASE.items()}.items():
        monkeypatch.setenv(key, value)
    monkeypatch.setenv("DEFAULT_LANGUAGE", "uz")
    monkeypatch.setenv("LOG_LEVEL", "DEBUG")
    s = Settings(_env_file=None)  # type: ignore[call-arg]
    assert s.default_language is Language.UZ
    assert s.log_level == "DEBUG"


def test_missing_required_fails() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, bot_token="x")  # type: ignore[call-arg]


def test_webhook_requires_url_and_secret() -> None:
    with pytest.raises(ValidationError, match="WEBHOOK_BASE_URL"):
        make(bot_mode="webhook")


def test_webhook_secret_charset() -> None:
    with pytest.raises(ValidationError, match="WEBHOOK_SECRET"):
        make(bot_mode="webhook", webhook_base_url="https://b.example.com", webhook_secret="bad!")


def test_webhook_url_joined() -> None:
    s = make(
        bot_mode="webhook",
        webhook_base_url="https://b.example.com/",
        webhook_secret="good_Secret-1",
    )
    assert s.webhook_url == "https://b.example.com/telegram/webhook"


def test_invalid_log_level_rejected() -> None:
    with pytest.raises(ValidationError):
        make(log_level="LOUD")
