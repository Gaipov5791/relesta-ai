# Step 1 — Relesta AI shell
- [ ] Apply Horizon branding, design tokens and typography.
- [ ] Add persistent collapsible sidebar and mobile drawer with bilingual routes.
- [ ] Reuse current workflows on separate pages and add a data-backed overview.
- [ ] Verify authenticated navigation, workflows and mobile layouts without changing data or auth.

# Corrections
- [x] Preserve sign-in across reloads and return visits; keep explicit sign-out secure.
- [x] Browse every property photo on cards and in details.
- [x] Automatically display linked property photos and implement Telegram photo publishing (5 sending tests passed).
- [x] Allow mobile lead details to scroll to Save.
- [x] Run focused tests and signed-in desktop/mobile checks (9 tests passed; galleries, reload, return visit, lead Save/readback, sign-out verified).
- [ ] Verify actual Telegram delivery — blocked until Telegram connection is available; no external channel messages sent during testing.