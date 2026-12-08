"""Контракт outbox: модели payload бота против `backend/docs/contracts/realtime-events.md`.

Документ и enum `BotOutboxType` бэкенда читаются только для чтения. Расхождение в типах событий
или в именах полей payload роняет тест.
"""

import re
from pathlib import Path
from typing import Any, Final

import pytest
from pydantic import BaseModel

from app.services.outbox.handlers.base import TemplateHandler
from app.services.outbox.handlers.collection_summary import CollectionSummaryPayload
from app.services.outbox.handlers.lock_reminder import LockReminderPayload
from app.services.outbox.handlers.registry import build_registry
from app.services.outbox.handlers.rows_returned import RowsReturnedPayload
from app.services.outbox.handlers.task_assigned import TaskAssignedPayload
from app.services.outbox.handlers.thanks_digest import ThanksDigestPayload
from app.services.outbox.models import OutboxEvent, OutboxType
from app.services.templates import TemplatesResponse, TemplateStore
from app.services.templates.defaults import builtin_templates
from tests.conftest import make_settings

BACKEND: Final = Path(__file__).resolve().parents[2] / "backend"
CONTRACT: Final = BACKEND / "docs" / "contracts" / "realtime-events.md"
BACKEND_ENUM: Final = BACKEND / "src" / "common" / "enums" / "bot-outbox.enums.ts"

# События без полей payload (`{}` в контракте): модели payload у них нет.
PAYLOADLESS: Final = frozenset({OutboxType.OPERATOR_UNLINKED})

PAYLOADS: Final[dict[OutboxType, type[BaseModel]]] = {
    OutboxType.TASK_ASSIGNED: TaskAssignedPayload,
    OutboxType.LOCK_REMINDER: LockReminderPayload,
    OutboxType.ROWS_RETURNED: RowsReturnedPayload,
    OutboxType.COLLECTION_SUMMARY: CollectionSummaryPayload,
    OutboxType.THANKS_DIGEST: ThanksDigestPayload,
}

OUTBOX_HEADING: Final = "## Outbox уведомлений бота"
ROW = re.compile(r"^\|\s*`(?P<type>[a-z]+\.[a-z_]+)`[^|]*\|[^|]*\|(?P<payload>.*)\|\s*$")
FIELD = re.compile(r'"([a-z_]+)"')


def documented_payloads() -> dict[str, set[str]]:
    """`type` -> имена полей payload (включая вложенные) из таблицы контракта."""
    result: dict[str, set[str]] = {}
    section = CONTRACT.read_text(encoding="utf-8").split(OUTBOX_HEADING, 1)[1]
    for line in section.splitlines():
        row = ROW.match(line)
        if row:
            result[row["type"]] = set(FIELD.findall(row["payload"].split("—")[0]))
    return result


def model_fields(model: type[BaseModel]) -> tuple[set[str], set[str]]:
    """(все имена полей, обязательные имена) с учётом вложенных моделей."""
    schema: dict[str, Any] = model.model_json_schema()
    defs: dict[str, Any] = schema.get("$defs", {})
    names: set[str] = set()
    required: set[str] = set()

    def walk(node: dict[str, Any], *, top: bool) -> None:
        if "$ref" in node:
            walk(defs[node["$ref"].rsplit("/", 1)[-1]], top=top)
            return
        for key in ("anyOf", "allOf"):
            for part in node.get(key, []):
                walk(part, top=top)
        if node.get("type") == "array" and "items" in node:
            walk(node["items"], top=top)
        for name, prop in node.get("properties", {}).items():
            names.add(name)
            if name in node.get("required", []):
                required.add(name)
            walk(prop, top=False)

    walk(schema, top=True)
    return names, required


def test_contract_table_is_parsed() -> None:
    assert set(documented_payloads()) >= {t.value for t in PAYLOADS}


def test_event_types_match_contract_and_backend_enum() -> None:
    documented = set(documented_payloads())
    bot = {t.value for t in OutboxType}
    assert bot == documented
    backend = set(re.findall(r"=\s*'([a-z]+\.[a-z_]+)'", BACKEND_ENUM.read_text(encoding="utf-8")))
    assert bot == backend


def test_every_type_has_a_payload_model_or_is_payloadless() -> None:
    assert set(PAYLOADS) | PAYLOADLESS == set(OutboxType)
    documented = documented_payloads()
    assert all(documented[t.value] == set() for t in PAYLOADLESS)


@pytest.mark.parametrize("type_", list(PAYLOADS), ids=lambda t: t.value)
def test_payload_model_matches_documented_fields(type_: OutboxType) -> None:
    documented = documented_payloads()[type_.value]
    names, required = model_fields(PAYLOADS[type_])
    assert required <= documented, f"{type_.value}: бот требует поля, которых нет в контракте"
    assert documented <= names, f"{type_.value}: контракт отдаёт поля, которые бот не знает"


async def _builtin_templates() -> TemplatesResponse:
    return builtin_templates()


def test_registry_has_a_handler_for_every_outbox_type() -> None:
    store = TemplateStore(_builtin_templates, ttl_seconds=1, retry_seconds=1)
    registry = build_registry(make_settings(), store)
    assert set(registry) == {t.value for t in OutboxType}
    for type_, model in PAYLOADS.items():
        handler = registry[type_.value]
        assert isinstance(handler, TemplateHandler)
        assert handler.payload_model is model


def test_envelope_fields_match_contract_text() -> None:
    text = CONTRACT.read_text(encoding="utf-8")
    for field in OutboxEvent.model_fields:
        assert f"`{field}`" in text, f"поле записи outbox `{field}` не описано в контракте"
