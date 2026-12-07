"""Модели ответа `GET /internal/bot/notification-templates`."""

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.config.constants import SUPPORTED_LANGUAGES, Language


class TemplateEvent(StrEnum):
    """События шаблонов; значения совпадают с `NotificationEvent` бэкенда."""

    NEW_TASK = "new_task"
    LOCK_EXPIRY_REMINDER = "lock_expiry_reminder"
    COLLECTION_SUMMARY = "collection_summary"
    COLLECTION_AUTO_FINISHED = "collection_auto_finished"
    ROW_RETURNED = "row_returned"
    THANKS_DIGEST = "thanks_digest"


type LocalizedText = dict[Language, str]


class NotificationTemplate(BaseModel):
    """Шаблон одного события: тексты на трёх языках, кнопка и переключатель."""

    model_config = ConfigDict(extra="ignore", frozen=True)

    event: str = Field(min_length=1)
    is_enabled: bool
    variables: list[str] = Field(default_factory=list)
    body: LocalizedText
    button: LocalizedText | None = None

    @field_validator("body", "button")
    @classmethod
    def _all_languages(cls, value: LocalizedText | None) -> LocalizedText | None:
        """Тексты есть на всех языках; иначе ответ считаем некорректным."""
        if value is not None and not set(SUPPORTED_LANGUAGES) <= value.keys():
            raise ValueError("нужны тексты на ru, uz, en")
        return value


class TemplatesResponse(BaseModel):
    """Набор шаблонов с версией (хэш содержимого) для логов и отладки."""

    model_config = ConfigDict(extra="ignore", frozen=True)

    version: str = Field(min_length=1)
    items: list[NotificationTemplate]
