"""Start or show WAHA default session on the VPS (QR for SCAN_QR_CODE)."""

from __future__ import annotations

import sys

from _ssh import connect


def main() -> int:
    client = connect()
    # Non-interactive: create/start session; QR PNG lands in volume.
    cmd = (
        "cd /opt/waha-broadcast && "
        "docker compose -p waha-broadcast exec -T mailer "
        "python -m broadcast session status; "
        "cd /opt/waha-broadcast && "
        "timeout 90 docker compose -p waha-broadcast exec -T mailer "
        "python -m broadcast session || true; "
        "cd /opt/waha-broadcast && "
        "docker compose -p waha-broadcast exec -T mailer "
        "python -m broadcast session status; "
        "docker compose -p waha-broadcast cp mailer:/data/qr.png "
        "/opt/waha-broadcast/qr.png 2>/dev/null || true; "
        "ls -la /opt/waha-broadcast/qr.png 2>/dev/null || echo NO_QR_YET"
    )
    stdin, stdout, stderr = client.exec_command(cmd, timeout=180)
    code = stdout.channel.recv_exit_status()
    sys.stdout.write(stdout.read().decode("utf-8", "replace"))
    err = stderr.read().decode("utf-8", "replace")
    if err.strip():
        sys.stdout.write(err)
    client.close()
    return code


if __name__ == "__main__":
    raise SystemExit(main())
