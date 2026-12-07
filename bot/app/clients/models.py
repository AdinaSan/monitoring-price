"""Pydantic-модели внутреннего API бэкенда `/api/v1/internal/bot`.

Этот модуль и `bot/docs/internal-api.md` — контракт для BE-1.12: бэкенд реализует его 1:1.
"""

from enum import StrEnum

from pydantic import BaseModel, ConfigDict

from app.config.constants import Language


class _Model(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)


class InvitationStatus(StrEnum):
    """Состояние ссылки-приглашения."""

    VALID = "valid"
    EXPIRED = "expired"
    USED = "used"
    NOT_FOUND = "not_found"


class InvitationCheck(_Model):
    """Ответ на проверку токена приглашения."""

    status: InvitationStatus
    operator_name: str | None = None
    ttl_hours: int | None = None


class ActivationRequest(_Model):
    """Активация оператора: токен, Telegram-аккаунт и номер из кнопки «Поделиться»."""

    token: str
    telegram_id: int
    phone: str
    language: Language


class ActivationStatus(StrEnum):
    """Итог сверки номера с приглашением."""

    ACTIVATED = "activated"
    PHONE_MISMATCH = "phone_mismatch"
    INVITATION_EXPIRED = "invitation_expired"
    INVITATION_USED = "invitation_used"
    REVOKED = "revoked"


class ActivationResult(_Model):
    """Ответ на активацию по телефону."""

    status: ActivationStatus
    operator_name: str | None = None
    wave: int | None = None
    language: Language | None = None


class UserState(StrEnum):
    """Состояние Telegram-аккаунта в системе."""

    ACTIVE = "active"
    REVOKED = "revoked"
    UNKNOWN = "unknown"


class UserStatus(_Model):
    """Статус пользователя по telegram_id."""

    telegram_id: int
    state: UserState
    operator_name: str | None = None
    language: Language | None = None


class LanguageUpdate(_Model):
    """Тело запроса сохранения языка."""

    language: Language
