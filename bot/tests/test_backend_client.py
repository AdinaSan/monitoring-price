import json
from collections.abc import Callable

import httpx
import pytest

from app.clients import BackendApiError, BackendClient, BackendUnavailableError
from app.clients.models import (
    ActivationRequest,
    ActivationStatus,
    InvitationStatus,
    UserState,
)
from app.config.constants import INTERNAL_TOKEN_HEADER, Language

Handler = Callable[[httpx.Request], httpx.Response]


def make_client(handler: Handler, retries: int = 2) -> BackendClient:
    return BackendClient(
        "http://backend/api/v1/",
        "secret-token",
        timeout=1,
        max_retries=retries,
        retry_backoff=0,
        transport=httpx.MockTransport(handler),
    )


async def test_check_invitation_url_and_auth() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"status": "valid", "operator_name": "Дилноза", "x": 1})

    async with make_client(handler) as client:
        result = await client.check_invitation("tok")
    assert result.status is InvitationStatus.VALID
    assert result.operator_name == "Дилноза"
    assert str(seen[0].url) == "http://backend/api/v1/internal/bot/invitations/tok"
    assert seen[0].headers[INTERNAL_TOKEN_HEADER] == "secret-token"
    assert "Authorization" not in seen[0].headers


async def test_activate_sends_body() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.method == "POST"
        assert json.loads(request.content) == {
            "token": "t",
            "telegram_id": 7,
            "phone": "+998901234567",
            "language": "uz",
        }
        return httpx.Response(200, json={"status": "phone_mismatch"})

    async with make_client(handler) as client:
        result = await client.activate(
            ActivationRequest(token="t", telegram_id=7, phone="+998901234567", language=Language.UZ)
        )
    assert result.status is ActivationStatus.PHONE_MISMATCH


async def test_get_user_status() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path.endswith("/users/42")
        return httpx.Response(200, json={"telegram_id": 42, "state": "revoked", "language": "uz"})

    async with make_client(handler) as client:
        status = await client.get_user_status(42)
    assert status.state is UserState.REVOKED
    assert status.language is Language.UZ


async def test_save_language_accepts_empty_204() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.method == "PUT"
        assert json.loads(request.content) == {"language": "en"}
        return httpx.Response(204)

    async with make_client(handler) as client:
        await client.save_language(42, Language.EN)


async def test_error_format_parsed_into_exception() -> None:
    body = {
        "code": "INVITATION_EXPIRED",
        "message_ru": "Ссылка устарела",
        "message_uz": "Havola eskirgan",
        "message_en": "Link expired",
        "details": {"hours": 72},
    }

    def handler(_: httpx.Request) -> httpx.Response:
        return httpx.Response(410, json=body)

    async with make_client(handler) as client:
        with pytest.raises(BackendApiError) as info:
            await client.check_invitation("old")
    err = info.value
    assert err.status_code == 410
    assert err.code == "INVITATION_EXPIRED"
    assert err.body.message(Language.UZ) == "Havola eskirgan"
    assert err.body.details == {"hours": 72}


async def test_non_standard_error_body_gets_fallback_code() -> None:
    def handler(_: httpx.Request) -> httpx.Response:
        return httpx.Response(500, text="<html>oops</html>")

    async with make_client(handler) as client:
        with pytest.raises(BackendApiError) as info:
            await client.get_user_status(1)
    assert info.value.code == "http_500"


async def test_retries_on_5xx_then_succeeds() -> None:
    calls = 0

    def handler(_: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        if calls < 3:
            return httpx.Response(503)
        return httpx.Response(200, json={"status": "used"})

    async with make_client(handler, retries=2) as client:
        result = await client.check_invitation("t")
    assert calls == 3
    assert result.status is InvitationStatus.USED


async def test_gives_up_after_retries() -> None:
    calls = 0

    def handler(_: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        raise httpx.ConnectError("down")

    async with make_client(handler, retries=1) as client:
        with pytest.raises(BackendUnavailableError):
            await client.get_user_status(1)
    assert calls == 2


async def test_no_retry_on_client_error() -> None:
    calls = 0

    def handler(_: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        return httpx.Response(403, json={"code": "FORBIDDEN"})

    async with make_client(handler) as client:
        with pytest.raises(BackendApiError):
            await client.get_user_status(1)
    assert calls == 1
