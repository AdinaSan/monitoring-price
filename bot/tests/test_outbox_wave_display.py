from app.services.outbox.handlers.task_assigned import display_wave


def test_iso_week_shows_only_the_week_number() -> None:
    assert display_wave("2026-W51") == "51"
    assert display_wave("2027-W02") == "2"


def test_unknown_format_is_shown_as_is() -> None:
    assert display_wave("45") == "45"
    assert display_wave("wave-x") == "wave-x"
