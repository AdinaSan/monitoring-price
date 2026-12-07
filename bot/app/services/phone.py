"""Нормализация номера из Telegram-контакта."""

PLUS = "+"


def normalize_phone(raw: str) -> str:
    """Оставляет цифры и ставит ведущий «+»: Telegram иногда присылает номер без него."""
    digits = "".join(ch for ch in raw if ch.isdigit())
    return f"{PLUS}{digits}"
