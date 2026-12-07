"""Клиент внутреннего API бэкенда: сервисный токен, таймауты, ретраи, типизированные ошибки."""

import asyncio
from collections.abc import Mapping
from types import TracebackType
from typing import Any, Self
from urllib.parse import quote

import httpx
import structlog
from pydantic import BaseModel

from app.clients.errors import BackendUnavailableError, parse_error
from app.clients.models import (
    ActivationRequest,
    ActivationResult,
    InvitationCheck,
    LanguageUpdate,
    UserStatus,
)
from app.config.constants import BACKEND_BASE_PATH, INTERNAL_TOKEN_HEADER, Language
from app.services.templates.models import TemplatesResponse

log = structlog.get_logger(__name__)

RETRYABLE_STATUSES = frozenset({502, 503, 504})
HTTP_ERROR_FROM = 400


class BackendClient:
    """Асинхронный клиент `/api/v1/internal/bot`; бизнес-логика остаётся на бэкенде."""

    def __init__(
        self,
        base_url: str,
        service_token: str,
        *,
        timeout: float,
        max_retries: int,
        retry_backoff: float,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._max_retries = max_retries
        self._retry_backoff = retry_backoff
        self._http = httpx.AsyncClient(
            base_url=f"{base_url.rstrip('/')}{BACKEND_BASE_PATH}",
            headers={INTERNAL_TOKEN_HEADER: service_token},
            timeout=timeout,
            transport=transport,
        )

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: TracebackType | None,
    ) -> None:
        await self.aclose()

    async def aclose(self) -> None:
        await self._http.aclose()

    async def check_invitation(self, token: str) -> InvitationCheck:
        """Проверяет токен из ссылки `/start <токен>` (BE-1.12)."""
        return InvitationCheck.model_validate(
            await self._request("GET", f"/invitations/{quote(token, safe='')}")
        )

    async def activate(self, request: ActivationRequest) -> ActivationResult:
        """Активирует оператора: сверка номера с приглашением на бэкенде (BE-1.12)."""
        data = await self._request("POST", "/activate", json=request)
        return ActivationResult.model_validate(data)

    async def get_user_status(self, telegram_id: int) -> UserStatus:
        """Статус пользователя по telegram_id: активен, отключён, неизвестен."""
        return UserStatus.model_validate(await self._request("GET", f"/users/{telegram_id}"))

    async def save_language(self, telegram_id: int, language: Language) -> None:
        """Сохраняет выбранный язык пользователя."""
        await self._request(
            "PUT", f"/users/{telegram_id}/language", json=LanguageUpdate(language=language)
        )

    async def mark_blocked(self, telegram_id: int) -> None:
        """Пользователь заблокировал бота (Telegram 403): бэкенд перестаёт писать ему в outbox."""
        await self._request("POST", f"/users/{telegram_id}/blocked")

    async def mark_unblocked(self, telegram_id: int) -> None:
        """Пользователь снова написал боту (`/start`): бэкенд снова ставит ему уведомления."""
        await self._request("DELETE", f"/users/{telegram_id}/blocked")

    async def get_notification_templates(self) -> TemplatesResponse:
        """Тексты уведомлений из админки: версия и шаблоны с переключателями (BOT-4.05)."""
        return TemplatesResponse.model_validate(
            await self._request("GET", "/notification-templates")
        )

    async def send_heartbeat(self) -> None:
        """Пульс бота: бэкенд запоминает время, админка показывает «онлайн» (BOT-4.06)."""
        await self._request("POST", "/heartbeat")

    async def _request(
        self, method: str, path: str, *, json: BaseModel | None = None
    ) -> Mapping[str, Any]:
        """Запрос с ретраями на сетевые сбои и 502/503/504; прочие ошибки сразу наверх."""
        body = json.model_dump(mode="json") if json is not None else None
        for attempt in range(self._max_retries + 1):
            last = attempt == self._max_retries
            try:
                response = await self._http.request(method, path, json=body)
            except httpx.TransportError as exc:
                if last:
                    raise BackendUnavailableError(f"{method} {path}: {exc!r}") from exc
            else:
                if response.status_code not in RETRYABLE_STATUSES:
                    return self._unwrap(response)
                if last:
                    raise BackendUnavailableError(f"{method} {path}: {response.status_code}")
            log.warning("backend_retry", method=method, path=path, attempt=attempt + 1)
            await asyncio.sleep(self._retry_backoff * 2**attempt)
        raise AssertionError("недостижимо")  # pragma: no cover

    @staticmethod
    def _unwrap(response: httpx.Response) -> Mapping[str, Any]:
        try:
            payload: Any = response.json() if response.content else {}
        except ValueError:
            payload = None
        if response.status_code >= HTTP_ERROR_FROM:
            raise parse_error(response.status_code, payload)
        if not isinstance(payload, dict):
            raise BackendUnavailableError("ответ бэкенда не является JSON-объектом")
        return payload
