"""Контракт бот <-> бэкенд: клиент бота сверяется с `backend/openapi.json` (только чтение).

Каждый запрос клиента должен попасть в существующую операцию (метод, путь), тело — пройти схему
запроса, а ответ по схеме бэкенда — разобраться моделями бота. Если бэкенд изменит контракт,
эти тесты падают с перечнем расхождений.
"""

import json
from collections.abc import Awaitable, Callable
from typing import Any

import httpx
import pytest
from openapi_support import INTERNAL_PREFIX, Spec
from pydantic import BaseModel

from app.clients import BackendClient
from app.clients.models import (
    ActivationRequest,
    ActivationResult,
    ActivationStatus,
    InvitationCheck,
    InvitationStatus,
    LanguageUpdate,
    UserState,
    UserStatus,
)
from app.config.constants import INTERNAL_TOKEN_HEADER, Language
from app.services.templates.models import NotificationTemplate, TemplateEvent, TemplatesResponse

SPEC = Spec.load()
BASE_URL = "http://backend/api/v1"
TELEGRAM_ID = 123456789
TOKEN = "k3J9xQ2mV8pLr4Tz7Nw1Bc6Hd0Fy5Gs2Ue9Ai3Ok8Ej"
PHONE = "+998901234567"

type Call = Callable[[BackendClient], Awaitable[object]]

# Все публичные методы клиента: (метод HTTP, шаблон пути в OpenAPI) -> вызов.
CALLS: dict[str, tuple[str, str, Call]] = {
    "check_invitation": (
        "GET",
        f"{INTERNAL_PREFIX}/invitations/{{token}}",
        lambda c: c.check_invitation(TOKEN),
    ),
    "activate": (
        "POST",
        f"{INTERNAL_PREFIX}/activate",
        lambda c: c.activate(
            ActivationRequest(
                token=TOKEN, telegram_id=TELEGRAM_ID, phone=PHONE, language=Language.UZ
            )
        ),
    ),
    "get_user_status": (
        "GET",
        f"{INTERNAL_PREFIX}/users/{{telegram_id}}",
        lambda c: c.get_user_status(TELEGRAM_ID),
    ),
    "save_language": (
        "PUT",
        f"{INTERNAL_PREFIX}/users/{{telegram_id}}/language",
        lambda c: c.save_language(TELEGRAM_ID, Language.EN),
    ),
    "mark_blocked": (
        "POST",
        f"{INTERNAL_PREFIX}/users/{{telegramId}}/blocked",
        lambda c: c.mark_blocked(TELEGRAM_ID),
    ),
    "mark_unblocked": (
        "DELETE",
        f"{INTERNAL_PREFIX}/users/{{telegramId}}/blocked",
        lambda c: c.mark_unblocked(TELEGRAM_ID),
    ),
    "get_notification_templates": (
        "GET",
        f"{INTERNAL_PREFIX}/notification-templates",
        lambda c: c.get_notification_templates(),
    ),
    "send_heartbeat": ("POST", f"{INTERNAL_PREFIX}/heartbeat", lambda c: c.send_heartbeat()),
}

# Модель бота -> схема бэкенда, из которой она читает поля.
MODEL_SCHEMAS: list[tuple[type[BaseModel], str]] = [
    (InvitationCheck, "BotInvitationCheck"),
    (ActivationRequest, "BotActivationRequest"),
    (ActivationResult, "BotActivationResult"),
    (UserStatus, "BotUserStatus"),
    (LanguageUpdate, "BotLanguageUpdate"),
    (TemplatesResponse, "BotNotificationTemplates"),
]


class Recorder:
    """Транспорт-заглушка: проверяет запрос по OpenAPI и отвечает примером из схемы бэкенда."""

    def __init__(self, *, nullable_as_none: bool) -> None:
        self.nullable_as_none = nullable_as_none
        self.seen: list[tuple[str, str]] = []
        self.problems: list[str] = []

    def handler(self, request: httpx.Request) -> httpx.Response:
        method, path = request.method, request.url.path
        found = SPEC.find(method, path)
        if found is None:
            self.problems.append(f"{method} {path}: такой операции нет в openapi.json")
            return httpx.Response(404, json={"code": "NOT_FOUND"})
        template, operation = found
        self.seen.append((method, template))
        self._check_security(operation, request)
        self._check_path_params(template, path, operation)
        self._check_body(request, operation, f"{method} {template}")
        code, schema = SPEC.success(operation)
        if schema is None:
            return httpx.Response(code)
        return httpx.Response(
            code, json=SPEC.sample(schema, nullable_as_none=self.nullable_as_none)
        )

    def _check_security(self, operation: dict[str, Any], request: httpx.Request) -> None:
        scheme = SPEC.doc["components"]["securitySchemes"]["serviceToken"]
        if {"serviceToken": []} not in operation.get("security", []):
            self.problems.append(f"{request.url.path}: операция не требует serviceToken")
        if scheme["name"] not in request.headers or scheme["name"] != INTERNAL_TOKEN_HEADER:
            self.problems.append(f"заголовок токена: бэкенд ждёт {scheme['name']}")

    def _check_path_params(self, template: str, path: str, operation: dict[str, Any]) -> None:
        names = [p["name"] for p in operation.get("parameters", []) if p["in"] == "path"]
        segments = zip(template.split("/"), path.split("/"), strict=True)
        values = {t.strip("{}"): v for t, v in segments if t.startswith("{")}
        if set(values) != set(names):
            self.problems.append(f"{template}: параметры пути {sorted(values)} != {sorted(names)}")
        for param in operation.get("parameters", []):
            value: object = values.get(param["name"])
            if param["in"] == "path" and isinstance(value, str):
                typed: object = int(value) if param["schema"].get("type") == "integer" else value
                self.problems += SPEC.validate(
                    typed, param["schema"], f"{template}:{param['name']}"
                )

    def _check_body(self, request: httpx.Request, operation: dict[str, Any], where: str) -> None:
        schema = SPEC.request_schema(operation)
        if schema is None:
            if request.content:
                self.problems.append(f"{where}: бэкенд не ждёт тела запроса")
            return
        if not request.content:
            self.problems.append(f"{where}: бэкенд ждёт тело запроса")
            return
        self.problems += SPEC.validate(json.loads(request.content), schema, where)


async def run_all(recorder: Recorder) -> dict[str, object]:
    client = BackendClient(
        "http://backend/api/v1",
        "svc",
        timeout=1,
        max_retries=0,
        retry_backoff=0,
        transport=httpx.MockTransport(recorder.handler),
    )
    async with client:
        return {name: await call(client) for name, (_, _, call) in CALLS.items()}


@pytest.mark.parametrize("nullable_as_none", [False, True], ids=["filled", "nullable-null"])
async def test_every_client_request_matches_openapi_and_responses_parse(
    nullable_as_none: bool,
) -> None:
    recorder = Recorder(nullable_as_none=nullable_as_none)
    results = await run_all(recorder)
    assert recorder.problems == []
    assert sorted(recorder.seen) == sorted((m, p) for m, p, _ in CALLS.values())
    assert isinstance(results["check_invitation"], InvitationCheck)
    assert isinstance(results["activate"], ActivationResult)
    assert isinstance(results["get_user_status"], UserStatus)
    assert isinstance(results["get_notification_templates"], TemplatesResponse)


def test_client_uses_every_internal_endpoint_of_the_backend_and_only_them() -> None:
    """Новый эндпоинт бота на бэкенде без вызова в клиенте — тоже сигнал расхождения."""
    backend = set(SPEC.operations())
    client = {(m, p) for m, p, _ in CALLS.values()}
    assert client - backend == set(), "клиент вызывает то, чего нет на бэкенде"
    assert backend - client == set(), "на бэкенде есть эндпоинты бота, которые клиент не вызывает"


def test_calls_table_covers_every_public_client_method() -> None:
    public = {
        name
        for name in dir(BackendClient)
        if not name.startswith("_")
        and name not in {"aclose"}
        and callable(getattr(BackendClient, name))
    }
    assert public == set(CALLS)


@pytest.mark.parametrize(("model", "schema_name"), MODEL_SCHEMAS)
def test_bot_model_fields_exist_in_backend_schema(model: type[BaseModel], schema_name: str) -> None:
    schema = SPEC.schema(schema_name)
    properties: dict[str, Any] = schema["properties"]
    assert set(model.model_fields) <= set(properties), "бот читает поля, которых нет у бэкенда"
    required_by_bot = {n for n, f in model.model_fields.items() if f.is_required()}
    assert required_by_bot <= set(schema.get("required", [])), "бот требует необязательное поле"
    if "additionalProperties" in schema and schema["additionalProperties"] is False:
        assert set(properties) <= set(model.model_fields), (
            "бэкенд отдаёт поле, которое бот не знает"
        )


def test_enums_are_identical_to_backend() -> None:
    def values(schema: str, prop: str) -> list[str]:
        resolved = SPEC.resolve(SPEC.schema(schema)["properties"][prop])
        return list(resolved["enum"])

    assert sorted(values("BotInvitationCheck", "status")) == sorted(InvitationStatus)
    assert sorted(values("BotActivationResult", "status")) == sorted(ActivationStatus)
    assert sorted(values("BotUserStatus", "state")) == sorted(UserState)
    assert sorted(values("BotLanguageUpdate", "language")) == sorted(Language)
    assert sorted(values("BotActivationRequest", "language")) == sorted(Language)


def test_template_events_known_to_the_bot_exist_on_backend() -> None:
    item = SPEC.resolve(SPEC.schema("BotNotificationTemplates")["properties"]["items"]["items"])
    backend_events = set(item["properties"]["event"]["enum"])
    assert {e.value for e in TemplateEvent} <= backend_events
    assert set(NotificationTemplate.model_fields) <= set(item["properties"])
    assert {n for n, f in NotificationTemplate.model_fields.items() if f.is_required()} <= set(
        item["required"]
    )


def test_error_format_matches_backend_error_response() -> None:
    from app.clients.errors import ErrorBody

    schema = SPEC.schema("ErrorResponse")
    assert {"code", "message_ru", "message_uz", "message_en", "details"} <= set(
        schema["properties"]
    )
    assert set(ErrorBody.model_fields) <= set(schema["properties"])
