"""Шаблоны: подстановка переменных, разбор ответа бэкенда, кеш (TTL, сбои, встроенные тексты)."""

import re
from typing import Any

import httpx
import pytest
from pydantic import ValidationError

from app.clients import BackendClient, BackendUnavailableError
from app.config.constants import INTERNAL_TOKEN_HEADER, SUPPORTED_LANGUAGES
from app.services.templates import (
    NotificationTemplate,
    TemplateEvent,
    TemplatesResponse,
    TemplateStore,
    render_template,
)
from app.services.templates.defaults import BUILTIN_VERSION, builtin_templates
from app.services.templates.render import PLACEHOLDER


def test_render_substitutes_variables_with_spaces() -> None:
    assert render_template("{{a}} и {{ b }} и {{  c_1  }}", {"a": "x", "b": 2, "c_1": "z"}) == (
        "x и 2 и z"
    )


def test_render_unknown_variable_is_empty() -> None:
    assert render_template("a{{nope}}b", {}) == "ab"


def test_render_keeps_non_matching_braces() -> None:
    assert render_template("{{Bad}} {x} {{1a}}", {"Bad": "no"}) == "{{Bad}} {x} {{1a}}"


def test_render_does_not_expand_values_twice() -> None:
    assert render_template("{{store}}", {"store": "{{wave}}", "wave": "51"}) == "{{wave}}"


def test_render_zero_is_kept() -> None:
    assert render_template("{{n}}", {"n": 0}) == "0"


def test_builtin_defaults_use_same_variables_in_all_languages() -> None:
    for item in builtin_templates().items:
        for language in SUPPORTED_LANGUAGES:
            names = set(PLACEHOLDER.findall(item.body[language]))
            assert names <= set(item.variables), (item.event, language)
        assert {
            frozenset(PLACEHOLDER.findall(item.body[lang])) for lang in SUPPORTED_LANGUAGES
        } == {frozenset(PLACEHOLDER.findall(item.body[SUPPORTED_LANGUAGES[0]]))}


def template_json(
    event: str = "new_task", *, enabled: bool = True, body: str = "B"
) -> dict[str, Any]:
    return {
        "event": event,
        "is_enabled": enabled,
        "variables": ["wave"],
        "body": {"ru": body, "uz": body, "en": body},
        "button": None,
    }


def response(version: str, *items: dict[str, Any]) -> TemplatesResponse:
    return TemplatesResponse.model_validate({"version": version, "items": list(items)})


def test_response_requires_all_languages() -> None:
    bad = template_json()
    bad["body"] = {"ru": "x"}
    with pytest.raises(ValidationError):
        NotificationTemplate.model_validate(bad)


class Clock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


class FakeFetch:
    """Последовательность ответов: набор или исключение."""

    def __init__(self, *results: TemplatesResponse | Exception) -> None:
        self.results = list(results)
        self.calls = 0

    async def __call__(self) -> TemplatesResponse:
        self.calls += 1
        result = self.results.pop(0) if len(self.results) > 1 else self.results[0]
        if isinstance(result, Exception):
            raise result
        return result


def make_store(fetch: FakeFetch, clock: Clock) -> TemplateStore:
    return TemplateStore(fetch, ttl_seconds=300, retry_seconds=30, clock=clock)


async def test_cache_serves_within_ttl_and_refreshes_after() -> None:
    clock = Clock()
    fetch = FakeFetch(
        response("v1", template_json(body="one")), response("v2", template_json(body="two"))
    )
    store = make_store(fetch, clock)

    first = await store.get(TemplateEvent.NEW_TASK)
    clock.now = 299
    again = await store.get(TemplateEvent.NEW_TASK)
    assert fetch.calls == 1
    assert first is not None
    assert again is not None
    assert again.body["ru"] == "one"

    clock.now = 300
    refreshed = await store.get(TemplateEvent.NEW_TASK)
    assert fetch.calls == 2
    assert refreshed is not None
    assert refreshed.body["ru"] == "two"


async def test_error_keeps_last_good_set_and_retries_sooner() -> None:
    clock = Clock()
    fetch = FakeFetch(
        response("v1", template_json(body="one")),
        BackendUnavailableError("down"),
        response("v3", template_json(body="three")),
    )
    store = make_store(fetch, clock)
    await store.get(TemplateEvent.NEW_TASK)

    clock.now = 300
    kept = await store.get(TemplateEvent.NEW_TASK)
    assert kept is not None
    assert kept.body["ru"] == "one"
    assert fetch.calls == 2

    clock.now = 329  # ещё рано повторять: пауза после сбоя 30 с
    await store.get(TemplateEvent.NEW_TASK)
    assert fetch.calls == 2

    clock.now = 330
    recovered = await store.get(TemplateEvent.NEW_TASK)
    assert fetch.calls == 3
    assert recovered is not None
    assert recovered.body["ru"] == "three"


async def test_never_fetched_falls_back_to_builtin_then_recovers() -> None:
    clock = Clock()
    fetch = FakeFetch(BackendUnavailableError("down"), response("v1", template_json(body="srv")))
    store = make_store(fetch, clock)

    builtin = await store.get(TemplateEvent.NEW_TASK)
    assert builtin is not None
    assert builtin.body["ru"].startswith("Новое задание на волну {{wave}}")
    assert builtin.is_enabled

    clock.now = 30
    fresh = await store.get(TemplateEvent.NEW_TASK)
    assert fresh is not None
    assert fresh.body["ru"] == "srv"


async def test_event_missing_in_response_uses_builtin() -> None:
    store = make_store(FakeFetch(response("v1", template_json("row_returned"))), Clock())
    template = await store.get(TemplateEvent.COLLECTION_SUMMARY)
    assert template is not None
    assert template.body["en"].startswith("Done: {{done}}")
    assert await store.get(TemplateEvent.COLLECTION_AUTO_FINISHED) is None


async def test_disabled_flag_is_passed_through() -> None:
    store = make_store(FakeFetch(response("v1", template_json(enabled=False))), Clock())
    template = await store.get(TemplateEvent.NEW_TASK)
    assert template is not None
    assert not template.is_enabled


def test_builtin_version_marker() -> None:
    assert builtin_templates().version == BUILTIN_VERSION


async def test_backend_client_fetches_templates() -> None:
    seen: list[httpx.Request] = []
    body = {
        "version": "b5f0c3e1a9d2c4e7",
        "items": [
            {
                **template_json("row_returned"),
                "button": {"ru": "Открыть", "uz": "Oçiş", "en": "Open"},
            }
        ],
    }

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json=body)

    client = BackendClient(
        "http://backend/api/v1/",
        "secret-token",
        timeout=1,
        max_retries=0,
        retry_backoff=0,
        transport=httpx.MockTransport(handler),
    )
    async with client:
        result = await client.get_notification_templates()
    assert result.version == "b5f0c3e1a9d2c4e7"
    assert result.items[0].button is not None
    assert str(seen[0].url) == "http://backend/api/v1/internal/bot/notification-templates"
    assert seen[0].headers[INTERNAL_TOKEN_HEADER] == "secret-token"


def test_placeholder_pattern_name_rules() -> None:
    assert re.fullmatch(PLACEHOLDER, "{{ time_left }}")
    assert not re.fullmatch(PLACEHOLDER, "{{Time}}")
