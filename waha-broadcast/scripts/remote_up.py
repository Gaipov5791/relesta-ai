"""One-shot: fix WAHA image tag on VPS and start isolated compose project."""

from __future__ import annotations

import os
import sys

import paramiko

HOST = "185.229.251.166"
KEY = os.path.expanduser("~/.ssh/id_ed25519")
REMOTE = "/opt/waha-broadcast"


def main() -> int:
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(
        HOST,
        username="root",
        key_filename=KEY,
        timeout=25,
        allow_agent=False,
        look_for_keys=False,
    )

    def run(cmd: str, timeout: int = 600) -> str:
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

    run(
        "sed -i 's|devlikeapro/waha:2026.11.1|devlikeapro/waha:gows-2026.11.1|' "
        f"{REMOTE}/docker-compose.yml"
    )
    run(f"grep image {REMOTE}/docker-compose.yml")
    run(f"cd {REMOTE} && docker compose -p waha-broadcast up -d --build", timeout=600)
    run("docker compose -p waha-broadcast ps")
    run(
        'docker ps --filter name=waha-broadcast '
        '--format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"'
    )
    run("docker compose ls")
    client.close()
    print("DONE")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
