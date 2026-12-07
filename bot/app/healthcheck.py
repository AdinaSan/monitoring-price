"""Healthcheck контейнера: `python -m app.healthcheck` (код 0 — бот жив, 1 — нет)."""

import sys

from app.config import get_settings
from app.services.liveness import is_alive


def main() -> int:
    """Проверяет свежесть файла жизни из настроек бота."""
    settings = get_settings()
    return 0 if is_alive(settings.liveness_file, settings.liveness_max_age_seconds) else 1


if __name__ == "__main__":
    sys.exit(main())
