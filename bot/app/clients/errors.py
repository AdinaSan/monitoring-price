"""Исключения клиента бэкенда и разбор единого формата ошибок."""

from typing import Any

from pydantic import BaseModel, ValidationError

from app.config.constants import Language


class ErrorBody(BaseModel):
    """Единый формат ошибки бэкенда: `{code, message_ru, message_uz, message_en, details}`."""

    code: str
    message_ru: str = ""
    message_uz: str = ""
    message_en: str = ""
    details: Any = None

    def message(self, language: Language) -> str:
        """Текст ошибки на языке пользователя."""
        return {
            Language.RU: self.message_ru,
            Language.UZ: self.message_uz,
            Language.EN: self.message_en,
        }[language]


class BackendError(Exception):
    """Базовая ошибка обращения к бэкенду."""


class BackendUnavailableError(BackendError):
    """Бэкенд недоступен: сеть, таймаут или 5xx после всех повторов."""


class BackendApiError(BackendError):
    """Бэкенд ответил ошибкой в едином формате."""

    def __init__(self, status_code: int, body: ErrorBody) -> None:
        super().__init__(f"{status_code} {body.code}")
        self.status_code = status_code
        self.body = body

    @property
    def code(self) -> str:
        return self.body.code


def parse_error(status_code: int, payload: object) -> BackendApiError:
    """Превращает тело ответа с ошибкой в типизированное исключение."""
    try:
        body = ErrorBody.model_validate(payload)
    except ValidationError:
        body = ErrorBody(code=f"http_{status_code}")
    return BackendApiError(status_code, body)
