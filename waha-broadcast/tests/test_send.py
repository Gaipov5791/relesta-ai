import threading

from broadcast.db import claim_send, connect, delivery_row, save_campaign
from broadcast.send import send_campaign
from tests.fakes import FakeWaha

PHONE = "971501234567"
OTHER = "971501111111"
TEMPLATE = "Hello, {name}!"


def _campaign(path, campaign_id="camp", contacts=None):
    conn = connect(path)
    try:
        save_campaign(conn, campaign_id, contacts or [(PHONE, "Amina Karim")])
    finally:
        conn.close()


def _send(path, fake, allowlist=None, campaign_id="camp", grace=0):
    return send_campaign(
        path,
        campaign_id,
        allowlist=allowlist if allowlist is not None else {PHONE, OTHER},
        template=TEMPLATE,
        client=fake,
        delay_seconds=0,
        grace_seconds=grace,
    )


def test_parallel_send_hits_waha_once(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    fake = FakeWaha(delay=0.2)
    fake.exists[PHONE] = {"numberExists": True, "chatId": "555@lid"}
    barrier = threading.Barrier(2)
    errors = []

    def worker():
        try:
            barrier.wait(timeout=5)
            _send(database, fake)
        except Exception as exc:
            errors.append(exc)

    threads = [threading.Thread(target=worker) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()

    assert errors == []
    assert fake.attempts == 1
    assert fake.sent == [{"chatId": "555@lid", "text": "Hello, Amina Karim!"}]
    conn = connect(database)
    try:
        row = delivery_row(conn, "camp", PHONE)
    finally:
        conn.close()
    assert row["status"] == "accepted"
    assert row["chat_id"] == "555@lid"
    assert row["message_id"]


def test_number_outside_allowlist_is_not_sent(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database, contacts=[(PHONE, "Amina Karim"), (OTHER, "Second")])
    fake = FakeWaha()
    report = _send(database, fake, allowlist={PHONE})
    assert report.accepted == 1
    assert report.skipped_allowlist == 1
    assert [item["chatId"] for item in fake.sent] == [f"{PHONE}@c.us"]


def test_empty_allowlist_sends_nothing(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    fake = FakeWaha()
    report = _send(database, fake, allowlist=set())
    assert report.empty_allowlist is True
    assert fake.attempts == 0


def test_timeout_and_server_error_stay_in_review(tmp_path):
    for failure in ("timeout", "server"):
        database = tmp_path / f"{failure}.db"
        _campaign(database)
        fake = FakeWaha()
        fake.failure = failure
        fake.failures_left = 1
        first = _send(database, fake)
        second = _send(database, fake)
        assert first.needs_review == 1
        assert second.skipped_existing == 1
        assert fake.attempts == 1
        conn = connect(database)
        try:
            assert delivery_row(conn, "camp", PHONE)["status"] == "needs_review"
        finally:
            conn.close()


def test_client_error_can_be_retried(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    fake = FakeWaha()
    fake.failure = "client"
    fake.failures_left = 1
    first = _send(database, fake)
    second = _send(database, fake)
    assert first.failed == 1
    assert second.accepted == 1
    assert fake.attempts == 2


def test_send_adds_jitter_above_the_base_pause(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    fake = FakeWaha()
    sleeps: list[float] = []

    class Rng:
        def uniform(self, _low, _high):
            return 0.4

    report = send_campaign(
        database,
        "camp",
        allowlist={PHONE},
        template=TEMPLATE,
        client=fake,
        delay_seconds=5,
        jitter_seconds=0.8,
        rng=Rng(),
        sleep=sleeps.append,
    )
    assert report.accepted == 1
    assert sleeps == [5.4]


def test_crashed_sending_row_is_not_retried(tmp_path):
    database = tmp_path / "broadcast.db"
    _campaign(database)
    conn = connect(database)
    try:
        assert claim_send(conn, "camp", PHONE) == "send"
        conn.execute(
            "UPDATE deliveries SET updated_at = ? WHERE phone = ?",
            ("2020-01-01T00:00:00+00:00", PHONE),
        )
    finally:
        conn.close()
    fake = FakeWaha()
    report = _send(database, fake)
    assert report.recovered == 1
    assert report.skipped_existing == 1
    assert fake.attempts == 0
    conn = connect(database)
    try:
        assert delivery_row(conn, "camp", PHONE)["status"] == "needs_review"
    finally:
        conn.close()
