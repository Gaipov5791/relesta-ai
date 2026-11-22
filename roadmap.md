# Step 1 — Relesta AI shell
- [x] Apply Horizon branding, design tokens and typography.
- [x] Add persistent collapsible sidebar and mobile drawer with bilingual routes.
- [x] Reuse current workflows on separate pages and add a data-backed overview.
- [x] Verify authenticated navigation, create form, language switch and restored session without changing data or auth; 20 tests passed.
- [x] Check mobile drawer, scrolling and readable controls at 393×764, 744×1133, 810×551, 1133×744 and 1280×832; no horizontal page overflow.

# Corrections
- [x] Preserve sign-in across reloads and return visits; keep explicit sign-out secure.
- [x] Browse every property photo on cards and in details.
- [x] Automatically display linked property photos and implement Telegram photo publishing (5 sending tests passed).
- [x] Allow mobile lead details to scroll to Save.
- [x] Run focused tests and signed-in desktop/mobile checks (9 tests passed; galleries, reload, return visit, lead Save/readback, sign-out verified).
- [ ] Verify actual Telegram delivery — blocked until Telegram connection is available; no external channel messages sent during testing.
# Step 2 — Catalog and media
- [x] Project fields, units table, Georgia/Zanzibar filter, catalog with search, project page with units and photo/video upload, media library.
- [ ] Load user's Georgia/Zanzibar photos, videos and prices — waiting for files.
