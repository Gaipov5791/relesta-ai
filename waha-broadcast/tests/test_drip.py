from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from broadcast.db import connect, get_warmup, resume_warmup, save_campaign
from broadcast.drip import DripConfig, daily_cap, run_drip
from tests.fakes import FakeTelegram, FakeWaha

DUBAI = ZoneInfo("Asia/Dubai")
PHONE = "971501111111"
OTHER = "971501234567"
TEMPLATE = "Hello, {name}!"
MONDAY = datetime(2026, 12, 7, 9, 0, tzinfo=DUBAI)
SUNDAY = datetime(2026, 12, 6, 12, 0, tzinfo=DUBAI)


class Still:
    def uniform(self, _low, _high):
        return 0.0


def _config(**kwargs) -> DripConfig:
    base = dict(
        enabled=True,
        campaign_id="camp",
        timezone="Asia/Dubai",
        window_start=time(9, 0),
        window_end=time(20, 0),
        start_cap=3,
        growth=1.18,
        max_cap=40,
        quiet_after=20,
        min_gap_seconds=5,
    )
    base.update(kwargs)
    return DripConfig(**base)


def _campaign(path, contacts=None):
    conn = connect(path)
    try:
        save_campaign(conn, "camp", contacts or [(PHONE, "Amina"), (OTHER, "Second")])
    finally:
        conn.close()


def _tick(path, fake, when, **kwargs):
    telegram = kwargs.pop("telegram", None)
    allowlist = kwargs.pop("allowlist", None)
    return run_drip(
        path,
        _config(**kwargs),
        allowlist=allowlist,
        template=TEMPLATE,
        client=fake,
        telegram=telegram,
        now=when,
        rng=Still(),
    )


def test_cap_grows_then_stops_at_the_ceiling():
    assert daily_cap(0, start=3, growth=1.18, maximum=40, cap_limit=None) == 3
    assert daily_cap(1, start=3, growth=1.18, maximum=40, cap_limit=None) == 4
    assert daily_cap(7, start=3, growth=1.18, maximum=40, cap_limit=None) == 10
    assert daily_cap(14, start=3, growth=1.18, maximum=40, cap_limit=None) == 30
    assert daily_cap(16, start=3, growth=1.18, maximum=40, cap_limit=None) == 40
    assert daily_cap(30, start=3, growth=1.18, maximum=40, cap_limit=None) == 40
    assert daily_cap(14, start=3, growth=1.18, maximum=40, cap_limit=15) == 15


def test_disabled_and_weekend_and_early_hour_send_nothing(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    fake = FakeWaha()
    disabled = _tick(database, fake, MONDAY, enabled=False)
    weekend = _tick(database, fake, SUNDAY)
    assert disabled.action == "disabled"
    assert weekend.action == "outside"
    conn = connect(database)
    try:
        assert get_warmup(conn)["started_on"] is None
    finally:
        conn.close()
    early = _tick(database, fake, datetime(2026, 12, 7, 8, 30, tzinfo=DUBAI))
    assert early.action == "outside"
    assert fake.attempts == 0
    conn = connect(database)
    try:
        assert get_warmup(conn)["started_on"] == "2026-12-07"
    finally:
        conn.close()


def test_one_recipient_per_tick_and_slots_spread_the_day(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    fake = FakeWaha()
    first = _tick(database, fake, MONDAY)
    second = _tick(database, fake, MONDAY)
    later = _tick(database, fake, datetime(2026, 12, 7, 12, 40, tzinfo=DUBAI))
    assert first.action == "sent"
    assert first.sent_phone == PHONE
    assert second.action == "waiting"
    assert later.action == "sent"
    assert later.sent_phone == OTHER
    assert fake.attempts == 2
    conn = connect(database)
    try:
        assert get_warmup(conn)["started_on"] == "2026-12-07"
    finally:
        conn.close()


def test_allowlist_keeps_other_campaign_numbers(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    fake = FakeWaha()
    report = _tick(database, fake, MONDAY, allowlist={OTHER})
    assert report.action == "sent"
    assert report.sent_phone == OTHER
    assert fake.attempts == 1


def test_stop_today_pauses_without_sending(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    conn = connect(database)
    try:
        conn.execute(
            "INSERT INTO stop_list (phone, chat_id, reason, created_at) VALUES (?, ?, 'stop', ?)",
            (PHONE, f"{PHONE}@c.us", "2026-12-07T06:00:00+00:00"),
        )
    finally:
        conn.close()
    fake = FakeWaha()
    telegram = FakeTelegram()
    report = _tick(database, fake, MONDAY, telegram=telegram)
    assert report.action == "paused"
    assert fake.attempts == 0
    assert "Stop" in telegram.messages[0]
    conn = connect(database)
    try:
        row = get_warmup(conn)
        assert row["paused"] == 1
        assert row["cap_limit"] == 3
    finally:
        conn.close()


def test_silence_after_twenty_halves_a_grown_cap(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database, contacts=[(PHONE, "Amina")])
    conn = connect(database)
    try:
        conn.execute(
            """
            INSERT INTO warmup_state
                (id, started_on, paused, session_ready, updated_at)
            VALUES (1, '2026-11-23', 0, 1, '2026-11-23T00:00:00+00:00')
            """
        )
        for index in range(20):
            phone = f"97150000{index:04d}"
            created = "2026-12-01T06:00:00+00:00"
            conn.execute(
                """
                INSERT INTO deliveries
                    (campaign_id, phone, message_id, status, created_at, updated_at)
                VALUES ('camp', ?, ?, 'accepted', ?, ?)
                """,
                (phone, f"m-{index}", created, created),
            )
    finally:
        conn.close()
    fake = FakeWaha()
    telegram = FakeTelegram()
    report = _tick(database, fake, MONDAY, telegram=telegram)
    assert report.action == "paused"
    assert fake.attempts == 0
    assert "нет ответов" in report.detail
    conn = connect(database)
    try:
        row = get_warmup(conn)
        assert row["cap_limit"] == 15
        assert row["started_on"] == "2026-11-23"
        assert row["quiet_floor"] == 20
        cleared = resume_warmup(conn)
        fresh = get_warmup(conn)
    finally:
        conn.close()
    assert cleared is True
    assert fresh["paused"] == 0
    assert fresh["cap_limit"] == 15
    assert fresh["started_on"] == "2026-11-23"
    again = _tick(database, fake, MONDAY, telegram=telegram)
    assert again.action == "sent"
    assert fake.attempts == 1


def test_daily_report_is_sent_once_after_the_window(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    conn = connect(database)
    try:
        conn.execute(
            """
            INSERT INTO deliveries
                (campaign_id, phone, message_id, status, created_at, updated_at)
            VALUES ('camp', ?, 'm-1', 'accepted', ?, ?)
            """,
            (PHONE, "2026-12-07T06:00:00+00:00", "2026-12-07T06:00:00+00:00"),
        )
    finally:
        conn.close()
    fake = FakeWaha()
    telegram = FakeTelegram()
    evening = datetime(2026, 12, 7, 20, 5, tzinfo=DUBAI)
    first = _tick(database, fake, evening, telegram=telegram)
    second = _tick(database, fake, evening + timedelta(minutes=15), telegram=telegram)
    assert first.action == "outside"
    assert first.reported is True
    assert second.reported is False
    assert len(telegram.messages) == 1
    assert "Отправлено: 1" in telegram.messages[0]
    assert "Потолок завтра: 4" in telegram.messages[0]
    assert "цель 30" in telegram.messages[0]
    assert fake.attempts == 0


def test_bad_session_pauses(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    fake = FakeWaha()
    fake.session_status = "FAILED"
    telegram = FakeTelegram()
    report = _tick(database, fake, MONDAY, telegram=telegram)
    assert report.action == "paused"
    assert fake.attempts == 0
    assert "FAILED" in telegram.messages[0]
    conn = connect(database)
    try:
        assert get_warmup(conn)["paused"] == 1
    finally:
        conn.close()
