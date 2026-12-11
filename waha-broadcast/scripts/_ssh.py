"""Общее SSH-подключение для скриптов. Адрес сервера в репозиторий не пишется.

WAHA_VPS_HOST — адрес VPS (обязательно), WAHA_VPS_USER — пользователь (root по умолчанию),
WAHA_VPS_KEY — путь к ключу (~/.ssh/id_ed25519). Ключ хоста сверяется с ~/.ssh/known_hosts:
незнакомый хост отклоняется, чтобы подменённый сервер не получил команды и файлы.
"""

from __future__ import annotations

import os

import paramiko


def connect() -> paramiko.SSHClient:
    host = os.environ.get("WAHA_VPS_HOST", "").strip()
    if not host:
        raise SystemExit("Задайте WAHA_VPS_HOST (адрес VPS). В код он не записывается.")
    user = os.environ.get("WAHA_VPS_USER", "root").strip() or "root"
    key = os.path.expanduser(os.environ.get("WAHA_VPS_KEY", "~/.ssh/id_ed25519"))
    client = paramiko.SSHClient()
    client.load_system_host_keys()
    client.set_missing_host_key_policy(paramiko.RejectPolicy())
    client.connect(
        host,
        username=user,
        key_filename=key,
        timeout=25,
        allow_agent=False,
        look_for_keys=False,
    )
    return client
