"""Inline-кнопка «Открыть задания»: Mini App с `startapp=task_<id>` или со списком."""

from dataclasses import dataclass
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

START_PARAM = "startapp"
TASK_PARAM_PREFIX = "task_"


def start_param(task_id: str | None) -> str | None:
    """`task_<id>` для одного задания, `None` — открыть список."""
    return f"{TASK_PARAM_PREFIX}{task_id}" if task_id else None


def deep_link(direct_link: str, param: str | None) -> str:
    """`https://t.me/<бот>/<app>?startapp=<param>` (без параметра — сама ссылка)."""
    return f"{direct_link.rstrip('/')}?{START_PARAM}={param}" if param else direct_link


def web_app_url(mini_app_url: str, param: str | None) -> str:
    """Адрес Mini App с `startapp` в query — запасной путь без прямой ссылки."""
    if not param:
        return mini_app_url
    parts = urlsplit(mini_app_url)
    query = [*parse_qsl(parts.query), (START_PARAM, param)]
    return urlunsplit(parts._replace(query=urlencode(query)))


def open_tasks_keyboard(
    text: str, *, mini_app_url: str, direct_link: str | None, task_id: str | None
) -> InlineKeyboardMarkup:
    """Текст кнопки — из шаблона. С прямой ссылкой — url-кнопка (`start_param`), иначе web_app."""
    param = start_param(task_id)
    if direct_link:
        button = InlineKeyboardButton(text=text, url=deep_link(direct_link, param))
    else:
        button = InlineKeyboardButton(
            text=text, web_app=WebAppInfo(url=web_app_url(mini_app_url, param))
        )
    return InlineKeyboardMarkup(inline_keyboard=[[button]])


@dataclass(frozen=True)
class MiniAppLink:
    """Куда ведёт кнопка: адрес Mini App и необязательная прямая ссылка t.me/<бот>/<app>."""

    mini_app_url: str
    direct_link: str | None = None

    def keyboard(self, text: str, task_id: str | None = None) -> InlineKeyboardMarkup:
        """Клавиатура с одной кнопкой; `task_id=None` — открыть список заданий."""
        return open_tasks_keyboard(
            text, mini_app_url=self.mini_app_url, direct_link=self.direct_link, task_id=task_id
        )
