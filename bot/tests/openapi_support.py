"""Чтение `backend/openapi.json` и минимальная проверка данных по его схемам (без jsonschema)."""

import json
import re
from pathlib import Path
from typing import Any, Final

OPENAPI_PATH: Final = Path(__file__).resolve().parents[2] / "backend" / "openapi.json"
INTERNAL_PREFIX: Final = "/api/v1/internal/bot"

type Schema = dict[str, Any]

_TYPES: Final[dict[str, type | tuple[type, ...]]] = {
    "string": str,
    "integer": int,
    "number": (int, float),
    "boolean": bool,
    "array": list,
    "object": dict,
}


class Spec:
    """OpenAPI-документ бэкенда: операции `/internal/bot/*`, схемы, проверка и примеры."""

    def __init__(self, document: dict[str, Any]) -> None:
        self.doc = document

    @classmethod
    def load(cls) -> Spec:
        return cls(json.loads(OPENAPI_PATH.read_text(encoding="utf-8")))

    def schemas(self) -> dict[str, Schema]:
        return dict(self.doc["components"]["schemas"])

    def schema(self, name: str) -> Schema:
        return self.resolve(self.schemas()[name])

    def resolve(self, schema: Schema) -> Schema:
        """Раскрывает `$ref` и одиночный `allOf` до самой схемы."""
        if "$ref" in schema:
            return self.resolve(self.schemas()[schema["$ref"].rsplit("/", 1)[-1]])
        if "allOf" in schema and len(schema["allOf"]) == 1:
            merged = {k: v for k, v in schema.items() if k != "allOf"}
            return {**self.resolve(schema["allOf"][0]), **merged}
        return schema

    def operations(self) -> dict[tuple[str, str], dict[str, Any]]:
        """(метод, путь-шаблон) -> операция, только внутренний API бота."""
        return {
            (method.upper(), path): operation
            for path, item in self.doc["paths"].items()
            if path.startswith(INTERNAL_PREFIX)
            for method, operation in item.items()
        }

    def find(self, method: str, path: str) -> tuple[str, dict[str, Any]] | None:
        """Операция по фактическому пути запроса (подстановка `{param}` -> сегмент)."""
        for (op_method, template), operation in self.operations().items():
            pattern = re.sub(r"\\\{[^/]+?\\\}", "[^/]+", re.escape(template))
            if op_method == method.upper() and re.fullmatch(pattern, path):
                return template, operation
        return None

    def request_schema(self, operation: dict[str, Any]) -> Schema | None:
        body = operation.get("requestBody")
        if not body:
            return None
        return self.resolve(body["content"]["application/json"]["schema"])

    def success(self, operation: dict[str, Any]) -> tuple[int, Schema | None]:
        """Первый 2xx-ответ: код и схема тела (None — тела нет)."""
        code = min(c for c in operation["responses"] if c.startswith("2"))
        content = operation["responses"][code].get("content")
        schema = content["application/json"]["schema"] if content else None
        return int(code), self.resolve(schema) if schema else None

    def validate(self, value: object, schema: Schema, where: str = "$") -> list[str]:
        """Список нарушений схемы; пусто — значение подходит."""
        schema = self.resolve(schema)
        if value is None:
            return [] if schema.get("nullable") else [f"{where}: null не разрешён"]
        errors: list[str] = []
        expected = _TYPES.get(schema.get("type", ""))
        if expected and (
            not isinstance(value, expected)
            or (isinstance(value, bool) and schema["type"] != "boolean")
        ):
            return [f"{where}: ожидался {schema['type']}, пришло {type(value).__name__}"]
        if "enum" in schema and value not in schema["enum"]:
            errors.append(f"{where}: {value!r} не из {schema['enum']}")
        if isinstance(value, str):
            errors += self._string_errors(value, schema, where)
        if isinstance(value, int) and "minimum" in schema:
            floor = schema["minimum"] + (1 if schema.get("exclusiveMinimum") else 0)
            if value < floor:
                errors.append(f"{where}: {value} меньше минимума {schema['minimum']}")
        if isinstance(value, dict):
            errors += self._object_errors(value, schema, where)
        if isinstance(value, list) and "items" in schema:
            for i, item in enumerate(value):
                errors += self.validate(item, schema["items"], f"{where}[{i}]")
        return errors

    @staticmethod
    def _string_errors(value: str, schema: Schema, where: str) -> list[str]:
        errors: list[str] = []
        if "pattern" in schema and not re.search(schema["pattern"], value):
            errors.append(f"{where}: {value!r} не подходит под {schema['pattern']}")
        if len(value) < schema.get("minLength", 0) or len(value) > schema.get("maxLength", 10**9):
            errors.append(f"{where}: длина {len(value)} вне лимитов")
        return errors

    def _object_errors(self, value: dict[str, Any], schema: Schema, where: str) -> list[str]:
        props: dict[str, Schema] = schema.get("properties", {})
        errors = [
            f"{where}.{name}: обязательное поле отсутствует"
            for name in schema.get("required", [])
            if name not in value
        ]
        for name, item in value.items():
            if name in props:
                errors += self.validate(item, props[name], f"{where}.{name}")
            elif schema.get("additionalProperties") is False:
                errors.append(f"{where}.{name}: поля нет в схеме бэкенда")
        return errors

    def sample(self, schema: Schema, *, nullable_as_none: bool = False) -> object:
        """Пример значения по схеме: `example`, иначе первый enum, иначе типовое."""
        schema = self.resolve(schema)
        if nullable_as_none and schema.get("nullable"):
            return None
        if "example" in schema:
            return schema["example"]
        if "enum" in schema:
            return schema["enum"][0]
        kind = schema.get("type")
        if kind == "object":
            return {
                name: self.sample(item, nullable_as_none=nullable_as_none)
                for name, item in schema.get("properties", {}).items()
            }
        if kind == "array":
            return [self.sample(schema["items"], nullable_as_none=nullable_as_none)]
        return {"string": "x", "integer": 1, "number": 1.5, "boolean": True}[kind]
