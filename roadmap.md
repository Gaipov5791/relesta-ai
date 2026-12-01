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
- [x] Import six verified projects, all 33 archive files, extracted project images and 868 priced/statused units; preserve originals and flag unconfirmed availability.
- [x] Complete document access and video playback/formats; 24 tests passed and signed-in catalog, source PDF, video playback, facts save/readback and five desktop/mobile sizes checked.
- [x] Link apartment4–9.jpeg and video1–7.mp4 to Ambassadori Island Batumi; authenticated project/media readback verified.
- [x] Link zanzybar.mp4 to AURA PARK; authenticated project playback and media-library readback verified.

# Step 3 — Content studio
- [x] Build four bilingual post formats with project/channel selection and source-aware generation; existing AI model preserved.
- [x] Add RU/EN editing, Telegram preview and persisted approval queue; both translations saved atomically under team access.
- [x] Add publication calendar, channel filters, approval, rescheduling and return-to-review; keep calendar state when closing the editor.
- [x] Verify actual RU/EN generation, save/readback, approval/calendar/reschedule/return flow, English UI and mobile scrolling; 28 tests passed and 393×764, 744×1133, 1133×744, 1280×832 and 819×551 checked.

# WhatsApp live testing
- [x] Add bilingual incoming dialogs, stored history, text reply form and server-side 24-hour window/opt-out enforcement.
- [x] Verify authenticated Andrei history, per-contact drafts, empty-text restriction and five desktop/mobile sizes with no horizontal overflow.
- [ ] Verify a new live reply through the form — waiting for permission to contact Andrei; no new message sent during implementation.
- [x] Grant Bakyt and Andrei administrator access for WhatsApp campaign testing.
- [x] Normalize pasted WhatsApp access tokens, including the actual leading `//`, before Meta API calls; 8 focused tests passed.
- [x] Verify the authenticated campaign panel on desktop/mobile and load the approved `hello_world` template from Meta without runtime errors.
- [x] Prior plain-text test to Andrei is stored with a read callback, verified in the dialog history; `hello_world` remains restricted to Meta's public test number.
