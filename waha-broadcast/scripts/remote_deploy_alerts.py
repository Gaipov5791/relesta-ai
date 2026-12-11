"""Upload alert-related files, recreate mailer, install health cron, smoke-test."""

from __future__ import annotations

import sys
import time
from pathlib import Path

from _ssh import connect

LOCAL = Path(__file__).resolve().parents[1]
REMOTE = "/opt/waha-broadcast"

FILES = [
    "broadcast/alerts.py",
    "broadcast/cli.py",
    "broadcast/webhook.py",
    "broadcast/telegram.py",
    "README.md",
    "tests/test_alerts.py",
]


def main() -> int:
    client = connect()

    def run(cmd: str, timeout: int = 300) -> str:
        stdin, stdout, stderr = client.exec_command(cmd, timeout=timeout)
        code = stdout.channel.recv_exit_status()
        out = stdout.read().decode("utf-8", "replace")
        err = stderr.read().decode("utf-8", "replace")
        sys.stdout.write(out)
        if err.strip():
            sys.stdout.write(err)
        if code != 0:
            raise SystemExit(f"FAIL {code}: {cmd}\n{out}{err}")
        return out

    sftp = client.open_sftp()
    for rel in FILES:
        local = LOCAL / rel
        remote = f"{REMOTE}/{rel.replace(chr(92), '/')}"
        parent = "/".join(remote.split("/")[:-1])
        run(f"mkdir -p {parent}")
        sftp.put(str(local), remote)
        print("uploaded", rel)
    sftp.close()

    run(f"cd {REMOTE} && docker compose -p waha-broadcast up -d --build --force-recreate --no-deps mailer")
    time.sleep(4)
    run(
        f"cd {REMOTE} && docker compose -p waha-broadcast exec -T mailer "
        "python -m broadcast session status"
    )
    run(
        f"cd {REMOTE} && docker compose -p waha-broadcast exec -T mailer "
        "python -m broadcast health"
    )

    # install cron if missing
    cron_line = (
        f"*/5 * * * * cd {REMOTE} && docker compose -p waha-broadcast exec -T mailer "
        "python -m broadcast health >> /var/log/waha-broadcast-health.log 2>&1"
    )
    run(
        "crontab -l 2>/dev/null | grep -v waha-broadcast-health | "
        f"{{ cat; echo '{cron_line}'; }} | crontab -"
    )
    run("crontab -l | grep waha-broadcast || true")

    smoke = (
        "from broadcast.config import Settings\n"
        "from broadcast.telegram import TelegramClient\n"
        "s = Settings.from_env()\n"
        "TelegramClient(s.telegram_bot_token, s.telegram_chat_id).send(\n"
        "    'WAHA alert: тест алертов подключён. Дальше пишем только при поломках.'\n"
        ")\n"
        "print('telegram_ok')\n"
    )
    sftp = client.open_sftp()
    with sftp.file(f"{REMOTE}/_smoke_alert.py", "w") as fh:
        fh.write(smoke)
    sftp.close()
    try:
        run(
            f"cd {REMOTE} && docker compose -p waha-broadcast cp _smoke_alert.py mailer:/app/_smoke_alert.py"
        )
        run(
            f"cd {REMOTE} && docker compose -p waha-broadcast exec -T -w /app mailer "
            "python /app/_smoke_alert.py"
        )
    finally:
        # Чистим и при ошибке: раньше файл оставался на сервере.
        client.exec_command(
            f"cd {REMOTE} && docker compose -p waha-broadcast exec -T mailer rm -f /app/_smoke_alert.py; "
            f"rm -f {REMOTE}/_smoke_alert.py"
        )[1].channel.recv_exit_status()
    client.close()
    print("DONE")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
