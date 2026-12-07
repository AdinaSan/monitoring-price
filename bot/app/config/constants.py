"""Именованные константы бота, не зависящие от окружения."""

from enum import StrEnum
from typing import Final


class Language(StrEnum):
    """Поддерживаемые языки интерфейса."""

    RU = "ru"
    UZ = "uz"
    EN = "en"


SUPPORTED_LANGUAGES: Final[tuple[Language, ...]] = tuple(Language)

# Подписи кнопок выбора языка: названия языков не переводятся.
LANGUAGE_LABELS: Final[dict[Language, str]] = {
    Language.RU: "Русский",
    Language.UZ: "Özbekça",
    Language.EN: "English",
}

BACKEND_BASE_PATH: Final = "/internal/bot"
WEBHOOK_SECRET_HEADER: Final = "X-Telegram-Bot-Api-Secret-Token"
WEBHOOK_SECRET_PATTERN: Final = r"^[A-Za-z0-9_-]{1,256}$"
LANGUAGE_CALLBACK_PREFIX: Final = "lang"
LANGUAGE_REDIS_KEY_PREFIX: Final = "bot:lang"
STRANGER_REDIS_KEY_PREFIX: Final = "bot:stranger"
INTERNAL_TOKEN_HEADER: Final = "X-Internal-Token"
# Токен из ссылки t.me/<bot>?start=<токен>: A-Z a-z 0-9 _ -, до 64 символов (правила Telegram)
INVITATION_TOKEN_PATTERN: Final = r"^[A-Za-z0-9_-]{1,64}$"
SECONDS_PER_HOUR: Final = 3600
SECONDS_PER_DAY: Final = 24 * SECONDS_PER_HOUR
DEFAULT_INVITATION_TTL_HOURS: Final = 72
DEFAULT_STRANGER_TTL_SECONDS: Final = 30 * SECONDS_PER_DAY

DEFAULT_TIMEZONE: Final = "Asia/Tashkent"
OUTBOX_DEAD_STREAM_MAXLEN: Final = 10_000
MS_PER_SECOND: Final = 1000
TELEGRAM_BLOCKED_MARKER: Final = "bot was blocked by the user"

DEFAULT_SENTRY_ENVIRONMENT: Final = "production"
# Файл жизни лежит внутри контейнера; в compose путь можно сменить переменной LIVENESS_FILE.
DEFAULT_LIVENESS_FILE: Final = "/tmp/bot-alive"
DEFAULT_LIVENESS_INTERVAL_SECONDS: Final = 15.0
DEFAULT_LIVENESS_MAX_AGE_SECONDS: Final = 60.0
