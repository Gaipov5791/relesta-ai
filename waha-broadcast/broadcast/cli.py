"""Команды: import, send, webhook, session, resolve-lid, health."""

from __future__ import annotations

import argparse

from broadcast.alerts import alert_send_problems, run_health, state_path_for
from broadcast.config import Settings, require_configured
from broadcast.db import connect, get_warmup, list_stops, resolve_lid, resume_warmup
from broadcast.drip import DripConfig, DripReport, run_drip
from broadcast.importer import import_workbook
from broadcast.phones import lid_chat_id, normalize_phone
from broadcast.send import CampaignNotFound, parse_allowlist, send_campaign
from broadcast.session import SessionError, ensure_session, format_status, pair_session, wait_until_ready
from broadcast.telegram import TelegramClient
from broadcast.template import load_template
from broadcast.waha import WahaAmbiguous, WahaClient, WahaRejected
from broadcast.webhook import make_handler, serve


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="broadcast")
    commands = parser.add_subparsers(dest="command", required=True)

    import_cmd = commands.add_parser("import", help="Прочитать Excel, показать предпросмотр, не отправлять")
    import_cmd.add_argument("file")
    import_cmd.set_defaults(func=cmd_import)

    send_cmd = commands.add_parser("send", help="Отправить кампанию только на номера из ALLOWLIST")
    send_cmd.add_argument("--campaign", required=True)
    send_cmd.set_defaults(func=cmd_send)

    webhook_cmd = commands.add_parser("webhook", help="Слушать ответы WAHA внутри Docker-сети")
    webhook_cmd.set_defaults(func=cmd_webhook)

    session_cmd = commands.add_parser("session", help="Создать сессию default и показать QR")
    session_cmd.add_argument("action", nargs="?", choices=("up", "status"), default="up")
    session_cmd.set_defaults(func=cmd_session)

    resolve_cmd = commands.add_parser("resolve-lid", help="Сопоставить @lid из стоп-листа с телефоном")
    resolve_cmd.add_argument("lid")
    resolve_cmd.add_argument("phone")
    resolve_cmd.set_defaults(func=cmd_resolve)

    health_cmd = commands.add_parser("health", help="Проверка WAHA/сессии; алерт в Telegram при смене")
    health_cmd.set_defaults(func=cmd_health)

    drip_cmd = commands.add_parser("drip", help="Одно сообщение по прогреву или снять паузу")
    drip_cmd.add_argument("action", nargs="?", choices=("tick", "resume"), default="tick")
    drip_cmd.set_defaults(func=cmd_drip)

    args = parser.parse_args(argv)
    return args.func(args)


def cmd_import(args) -> int:
    settings = Settings.from_env()
    template = load_template(settings.template_path)
    try:
        report = import_workbook(
            args.file,
            settings.database_path,
            template,
            default_region=settings.default_region,
        )
    except (FileNotFoundError, ValueError) as exc:
        print(exc)
        return 1
    print(f"Кампания: {report.campaign_id}")
    print(f"Контактов: {len(report.contacts)}")
    print(f"Пропущено: {len(report.skipped)}")
    for row in report.skipped:
        print(f"  строка {row.row}: {row.reason} ({row.raw})")
    print(f"Конфликты имён: {len(report.conflicts)}")
    for item in report.conflicts:
        print(f"  {item.phone}: оставлено {item.kept!r}, пропущено {item.ignored!r}")
    print("Предпросмотр:")
    shown = report.previews[:5]
    for preview in shown:
        print("---")
        print(preview)
    extra = len(report.previews) - len(shown)
    if extra:
        print(f"--- и ещё {extra}")
    print("Импорт никого не отправляет.")
    print(f"ALLOWLIST сейчас: {len(settings.allowlist())}.")
    print(f"Дальше: python -m broadcast send --campaign {report.campaign_id}")
    return 0


def cmd_send(args) -> int:
    settings = Settings.from_env()
    require_configured(settings.waha_api_key, "WAHA_API_KEY")
    template = load_template(settings.template_path)
    client = WahaClient(
        settings.waha_base_url,
        settings.waha_api_key,
        settings.waha_session,
        settings.waha_timeout,
    )
    try:
        report = send_campaign(
            settings.database_path,
            args.campaign,
            allowlist=parse_allowlist(settings.allowlist_raw, settings.default_region),
            template=template,
            client=client,
            delay_seconds=settings.send_delay_seconds,
            grace_seconds=settings.send_review_grace_seconds,
            jitter_seconds=settings.send_jitter_seconds,
        )
    except CampaignNotFound:
        print("Кампания не найдена.")
        return 1
    if report.paused:
        print("Отправка приостановлена. В стоп-листе есть @lid без номера:")
        for lid in report.unresolved:
            print(f"- {lid}")
        print("Сопоставьте его: python -m broadcast resolve-lid <lid> <телефон>")
        return 3
    if report.empty_allowlist:
        print("ALLOWLIST пуст. Отправка никому не выполняется.")
        return 3
    print(f"Принято WAHA: {report.accepted}")
    print(f"Нужна проверка: {report.needs_review}")
    print(f"Ошибка: {report.failed}")
    print(f"Вне списка: {report.skipped_allowlist}")
    print(f"Стоп-лист: {report.skipped_stop}")
    print(f"Уже есть в кампании: {report.skipped_existing}")
    if report.recovered:
        print(f"Переведено в needs_review из sending: {report.recovered}")
    print("«Принято» ещё не значит «доставлено». Доставка ставится только по message.ack от DEVICE и выше.")
    if settings.telegram_bot_token and settings.telegram_chat_id:
        telegram = TelegramClient(settings.telegram_bot_token, settings.telegram_chat_id)
        if alert_send_problems(telegram, args.campaign, report):
            print("Алерт о проблемах отправки ушёл в Telegram.")
    return 0


def cmd_drip(args) -> int:
    settings = Settings.from_env()
    if args.action == "resume":
        return _cmd_resume(settings)
    if not settings.drip_enabled:
        print("DRIP_ENABLED выключен. Ничего не отправлено.")
        return 0
    require_configured(settings.waha_api_key, "WAHA_API_KEY")
    template = load_template(settings.template_path)
    client = WahaClient(
        settings.waha_base_url,
        settings.waha_api_key,
        settings.waha_session,
        settings.waha_timeout,
    )
    telegram = None
    if settings.telegram_bot_token and settings.telegram_chat_id:
        telegram = TelegramClient(settings.telegram_bot_token, settings.telegram_chat_id)
    report = run_drip(
        settings.database_path,
        _drip_config(settings),
        allowlist=settings.allowlist(),
        template=template,
        client=client,
        telegram=telegram,
    )
    print(_drip_line(report))
    if report.reported:
        print("Дневной отчёт ушёл в Telegram.")
    if report.action == "missing_campaign":
        return 1
    if report.action == "no_campaign":
        return 1
    return 0


def _cmd_resume(settings: Settings) -> int:
    conn = connect(settings.database_path)
    try:
        cleared = resume_warmup(conn)
        row = get_warmup(conn)
    finally:
        conn.close()
    if not cleared or row is None:
        print("Паузы не было.")
        return 0
    print(f"Пауза снята. Потолок не выше {row['cap_limit']}. День старта не сброшен.")
    return 0


def _drip_config(settings: Settings) -> DripConfig:
    return DripConfig(
        enabled=settings.drip_enabled,
        campaign_id=settings.drip_campaign,
        timezone=settings.drip_timezone,
        window_start=settings.drip_window_start,
        window_end=settings.drip_window_end,
        start_cap=settings.drip_start_cap,
        growth=settings.drip_growth,
        max_cap=settings.drip_max_cap,
        quiet_after=settings.drip_quiet_after,
        min_gap_seconds=settings.send_delay_seconds,
    )


def _drip_line(report: DripReport) -> str:
    labels = {
        "disabled": "DRIP_ENABLED выключен. Ничего не отправлено.",
        "no_campaign": "DRIP_CAMPAIGN пуст.",
        "missing_campaign": "Кампания не найдена.",
        "paused": f"Рассылка на паузе: {report.detail}",
        "outside": "Вне окна будней.",
        "waiting": f"Ждём следующий слот. Сегодня {report.sent_today} из {report.cap}.",
        "cap_reached": f"Дневной потолок выбран: {report.sent_today} из {report.cap}.",
        "sent": (
            f"Отправлено одно сообщение на {report.sent_phone}. "
            f"Сегодня {report.sent_today} из {report.cap}."
        ),
        "empty": "В кампании не осталось получателей.",
        "unresolved": f"В стоп-листе есть @lid без номера: {report.detail}",
        "failed": f"Сообщение на {report.sent_phone} не принято.",
        "needs_review": f"Сообщение на {report.sent_phone} требует проверки.",
        "stopped": "Номер в стоп-листе.",
        "session": f"Сессия не WORKING ({report.detail}). Отправка пропущена.",
    }
    return labels.get(report.action, report.action)


def cmd_health(_args) -> int:
    settings = Settings.from_env()
    require_configured(settings.waha_api_key, "WAHA_API_KEY")
    client = WahaClient(
        settings.waha_base_url,
        settings.waha_api_key,
        settings.waha_session,
        settings.waha_timeout,
    )
    telegram = None
    if settings.telegram_bot_token and settings.telegram_chat_id:
        telegram = TelegramClient(settings.telegram_bot_token, settings.telegram_chat_id)
    code, summary = run_health(client, telegram, state_path_for(settings.database_path))
    print(summary)
    return code


def cmd_webhook(_args) -> int:
    settings = Settings.from_env()
    require_configured(settings.waha_api_key, "WAHA_API_KEY")
    require_configured(settings.webhook_secret, "WEBHOOK_SECRET")
    if not settings.telegram_bot_token or not settings.telegram_chat_id:
        print("Telegram не настроен: ответ Yes останется в базе со статусом pending.")
    client = WahaClient(
        settings.waha_base_url,
        settings.waha_api_key,
        settings.waha_session,
        settings.waha_timeout,
    )
    telegram = TelegramClient(settings.telegram_bot_token, settings.telegram_chat_id)
    handler = make_handler(
        settings.database_path,
        settings.phrases_path,
        client,
        telegram,
        settings.waha_session,
        settings.webhook_secret,
    )
    serve(settings.webhook_host, settings.webhook_port, handler)
    return 0


def cmd_session(args) -> int:
    settings = Settings.from_env()
    require_configured(settings.waha_api_key, "WAHA_API_KEY")
    require_configured(settings.webhook_secret, "WEBHOOK_SECRET")
    client = WahaClient(
        settings.waha_base_url,
        settings.waha_api_key,
        settings.waha_session,
        settings.waha_timeout,
    )
    if args.action == "status":
        return _print_status(settings, client)
    try:
        wait_until_ready(client)
        session = ensure_session(client, settings.webhook_url, settings.webhook_secret)
        if str(session.get("status") or "") != "WORKING":
            session = pair_session(client, settings.qr_path)
    except SessionError as exc:
        print(exc)
        return 1
    print(format_status(session, _stops(settings)))
    if str(session.get("status") or "") != "WORKING":
        return 1
    print("Сессия готова к отправке.")
    return 0


def cmd_resolve(args) -> int:
    settings = Settings.from_env()
    phone = normalize_phone(args.phone, settings.default_region)
    if not phone:
        print("Номер не разобран. Нужен международный формат.")
        return 1
    try:
        chat_id = lid_chat_id(args.lid)
    except ValueError as exc:
        print(exc)
        return 1
    conn = connect(settings.database_path)
    try:
        found = resolve_lid(conn, chat_id, phone)
    finally:
        conn.close()
    if not found:
        print(f"{chat_id} нет в стоп-листе.")
        return 1
    print(f"{chat_id} сопоставлен с {phone}. Этот номер остаётся в стоп-листе.")
    return 0


def _print_status(settings: Settings, client: WahaClient) -> int:
    try:
        session = client.get_session()
    except (WahaAmbiguous, WahaRejected) as exc:
        print(f"WAHA: {exc}")
        session = None
    print(format_status(session, _stops(settings)))
    if session and session.get("status") == "WORKING":
        return 0
    return 1


def _stops(settings: Settings):
    conn = connect(settings.database_path)
    try:
        return list_stops(conn)
    finally:
        conn.close()
