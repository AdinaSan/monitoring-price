import json
from typing import Any
from unittest.mock import MagicMock

import pytest
import structlog

from app.config import Settings
from app.log import setup_logging
from app.services import sentry as sentry_module
from app.services.sentry import init_sentry, sentry_processor

BASE: dict[str, Any] = {
    "bot_token": "123:abc",
    "backend_api_url": "http://backend:3000/api/v1",
    "backend_service_token": "svc",
    "mini_app_url": "https://app.example.com",
}


def make(**overrides: Any) -> Settings:
    return Settings(_env_file=None, **{**BASE, **overrides})


def test_sentry_is_noop_without_dsn(monkeypatch: pytest.MonkeyPatch) -> None:
    init = MagicMock()
    monkeypatch.setattr(sentry_module.sentry_sdk, "init", init)
    assert init_sentry(make(), "bot") is False
    init.assert_not_called()


def test_empty_dsn_from_env_means_disabled(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SENTRY_DSN", "")
    monkeypatch.setenv("SENTRY_RELEASE", "")
    settings = make()
    assert settings.sentry_dsn is None
    assert settings.sentry_release is None


def test_sentry_init_with_dsn(monkeypatch: pytest.MonkeyPatch) -> None:
    init = MagicMock()
    monkeypatch.setattr(sentry_module.sentry_sdk, "init", init)
    monkeypatch.setattr(sentry_module.sentry_sdk, "set_tag", MagicMock())
    dsn = "https://key@o1.ingest.sentry.io/2"
    settings = make(sentry_dsn=dsn, sentry_environment="staging", sentry_traces_sample_rate=0.25)
    assert init_sentry(settings, "bot") is True
    kwargs = init.call_args.kwargs
    assert kwargs["dsn"] == dsn
    assert kwargs["environment"] == "staging"
    assert kwargs["traces_sample_rate"] == 0.25
    assert dsn not in repr(settings)


def test_sentry_sample_rate_is_bounded() -> None:
    with pytest.raises(ValueError, match="sentry_traces_sample_rate"):
        make(sentry_traces_sample_rate=1.5)


def test_empty_optional_urls_from_env_are_none(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MINI_APP_DIRECT_LINK", "")
    monkeypatch.setenv("WEBHOOK_BASE_URL", "")
    settings = make()
    assert settings.mini_app_direct_link is None
    assert settings.webhook_base_url is None


def test_processor_captures_only_errors_with_exception(monkeypatch: pytest.MonkeyPatch) -> None:
    capture = MagicMock()
    monkeypatch.setattr(sentry_module.sentry_sdk, "capture_exception", capture)
    boom = RuntimeError("boom")
    sentry_processor(None, "error", {"level": "error", "exc_info": boom})
    sentry_processor(None, "info", {"level": "info", "exc_info": boom})
    sentry_processor(None, "error", {"level": "error", "event": "no exception"})
    capture.assert_called_once_with(boom)


def test_liveness_defaults() -> None:
    settings = make()
    assert settings.liveness_max_age_seconds > settings.liveness_interval_seconds


def test_json_logs_are_structured(capsys: pytest.CaptureFixture[str]) -> None:
    setup_logging(make(log_format="json", log_level="INFO"))
    try:
        structlog.get_logger("test").info("hello", answer=42)
    finally:
        structlog.reset_defaults()
        structlog.contextvars.clear_contextvars()
    record = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert record["event"] == "hello"
    assert record["answer"] == 42
    assert record["level"] == "info"
    assert record["service"] == "bot"
    assert "timestamp" in record
