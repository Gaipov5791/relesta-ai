from broadcast.phones import excel_phone_to_text, normalize_phone
from broadcast.send import parse_allowlist


def test_excel_float_keeps_every_digit():
    assert excel_phone_to_text(971501234567.0) == "971501234567"
    assert "e" not in excel_phone_to_text(971501234567.0).lower()


def test_excel_number_and_plus_string_are_one_key():
    assert normalize_phone(971501234567) == "971501234567"
    assert normalize_phone("+971 50 123 4567") == "971501234567"
    assert normalize_phone("971501234567") == normalize_phone("+971501234567")


def test_empty_allowlist_matches_nobody():
    assert parse_allowlist("") == set()
    assert parse_allowlist("   ") == set()
    assert parse_allowlist("+971501234567, +971501111111") == {"971501234567", "971501111111"}
