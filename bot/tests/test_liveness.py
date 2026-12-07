import asyncio
import os
from pathlib import Path

import pytest

from app import healthcheck
from app.config import get_settings
from app.services.liveness import LivenessRunner, is_alive, touch_liveness

MAX_AGE = 60.0


def test_missing_file_is_not_alive(tmp_path: Path) -> None:
    assert not is_alive(tmp_path / "absent", MAX_AGE)


def test_fresh_file_is_alive(tmp_path: Path) -> None:
    path = tmp_path / "nested" / "alive"
    touch_liveness(path)
    assert is_alive(path, MAX_AGE)


def test_stale_file_is_not_alive(tmp_path: Path) -> None:
    path = tmp_path / "alive"
    touch_liveness(path)
    os.utime(path, (1.0, 1.0))
    assert not is_alive(path, MAX_AGE)


def test_age_boundary_uses_given_clock(tmp_path: Path) -> None:
    path = tmp_path / "alive"
    touch_liveness(path)
    modified = path.stat().st_mtime
    assert is_alive(path, MAX_AGE, now=modified + MAX_AGE)
    assert not is_alive(path, MAX_AGE, now=modified + MAX_AGE + 1)


async def test_runner_refreshes_file_and_removes_it_on_stop(tmp_path: Path) -> None:
    path = tmp_path / "alive"
    runner = LivenessRunner(path, interval=0.01)
    runner.start()
    assert path.exists()
    os.utime(path, (1.0, 1.0))
    await asyncio.sleep(0.1)
    assert is_alive(path, MAX_AGE)
    await runner.stop()
    assert not path.exists()


async def test_runner_stop_without_start_is_noop(tmp_path: Path) -> None:
    await LivenessRunner(tmp_path / "alive", interval=0.01).stop()


def test_healthcheck_exit_code(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    path = tmp_path / "alive"
    for key, value in {
        "BOT_TOKEN": "123:abc",
        "BACKEND_API_URL": "http://backend:3000/api/v1",
        "BACKEND_SERVICE_TOKEN": "svc",
        "MINI_APP_URL": "https://app.example.com",
        "LIVENESS_FILE": str(path),
    }.items():
        monkeypatch.setenv(key, value)
    get_settings.cache_clear()
    try:
        assert healthcheck.main() == 1
        touch_liveness(path)
        assert healthcheck.main() == 0
    finally:
        get_settings.cache_clear()
