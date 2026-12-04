# Daymark

Daymark is a personal home page for the small and big things that make up your life: daily tasks, work and home errands, goals, books and films, ideas to try, and a vision board. It is designed to feel calm and useful rather than like another work project.

## Run it

Daymark is a static website with no build step and no dependencies.

1. Download or clone this repository.
2. Open `index.html` in a recent browser. Photo mode and direct photo uploads require the local web server below.

For a local web server, run `python -m http.server 8000` from the project folder and visit `http://localhost:8000`. Any static file server works. Daymark itself has no required account or backend; the optional Gmail connection needs your own Google OAuth setup. Direct folder uploads need Chrome or Edge.

The offline app shell and installation prompt require HTTPS, except on `localhost`, which browsers treat as a secure development origin. GitHub Pages serves over HTTPS. Open Daymark once while online so the shell can be cached before using it offline.

## What is included

- **Home warranty files:** save up to 10 PDF/JPG/PNG/WebP files per asset (10 MB per file, 50 MB total) in this browser. They are not part of JSON backups; download them individually before moving to another browser or device.
- **Overview:** a daily snapshot, quick task entry, goal progress, focus note, and rotating reminders.
- **Inbox:** optional Gmail-only updates show the unread count and five recent sender/subject/date headers when you request them. Daymark asks only for the Gmail metadata scope; it does not request message bodies or attachments. Google access tokens and fetched headers stay in memory and are not saved. Set up your own Google OAuth client in [Gmail setup](docs/GMAIL_SETUP.md).
- **My tasks:** add and edit personal, work, and home tasks with optional due dates; filter by category; see overdue and upcoming labels; mark complete; and remove tasks.
- **Notes:** write, edit, search, and delete longer notes in a collection separate from tasks and goals.
- **Notes organization:** add comma separated tags, search them, or filter the collection by tag.
- **Goals:** add and edit intentions organized by daily, weekly, monthly, quarterly, and yearly rhythm. Completion bars follow their period and begin a fresh cycle at the next period boundary.
- **Finance:** manually log and edit income and expenses, set monthly and category spending limits, add and edit recurring bills by month, record confirmed bill payments as monthly expense transactions without duplicates, and follow and edit savings goals while keeping the amount saved. Review all transaction CSV rows (`date,description,amount,type,category`) before import; exact duplicates are flagged and excluded unless you choose to include them. Bulk-add recurring bills from a reviewed `name,amount,day` paste. Choose INR, USD, EUR, or GBP.
- **Home management:** track household stock by area, restock levels, and expiry dates; edit saved item details without creating duplicates; see expired items separately from those due within 14 days, with the nearest dates at the top of the stock list; build restock lists, record partial amounts used, preview and confirm grocery paste imports, and optionally log purchase cost to Finance. Grocery list imports accept an optional known ingredient density in g/ml, which improves cookbook matching without guessing. Edit repairs and maintenance jobs in place while preserving completion history and existing Finance entries; schedule one-time, preset, or custom intervals of 1–365 days, weeks, or months; save and edit seasonal templates without changing already scheduled jobs; track repair costs; and keep appliance purchase dates, make/model, optional serial numbers, support links, notes, warranty reminders, and linked dated service history in an editable home asset register.
- **Receipt import:** where the experimental browser TextDetector API is available, select a receipt photo and review each detected line in editable fields before sending it to the existing receipt review. The browser handles the image; Daymark does not upload or save it. Recognition may be unavailable or inaccurate, so every field needs checking. The CSV or tab-separated paste importer remains available, and tax or discount inference is not configured.
- **Hobbies:** edit hobby paths while keeping practice sessions that you can edit or remove without losing the rest of the hobby, editable milestones, and projects; track long-running goals, practice minutes, notes, safe external learning links, and editable project titles, dates, and notes with checkpoint progress. Save reusable learning plans with up to 30 steps, then start a project from a plan under any hobby; edits or removal of the template do not change projects already started.
- **Cookbook:** save, edit, rate, and annotate recipes; record per-recipe substitutions; compare ingredient quantities with pantry stock when units are compatible; mark recipes as made; plan and edit meals for the coming week, surface ingredient gaps, and send known shortages to errands. Compatible stock rows are combined, including micrograms to grams and cubic centimetres to millilitres. You can enter a known ingredient density (g/ml) on a pantry item to compare its mass and volume quantities; Daymark never supplies or guesses a density. Imported and restored values are validated. Recipe quantity ranges use their upper bound, including ranges written with “to” and common approximate prefixes; unknown or incompatible units stay in a separate pantry-check list.
- **Plans and routines:** add and edit dated events with place, people, prep notes, repeats, and optional browser alerts ten minutes before timed plans. Enable reminders in Settings for dated tasks and errands, due bills, household expiry, renewal, warranty, and maintenance dates, plus approaching hobby and project targets.
- **Errands:** add and edit pickups, shopping, returns, and appointments in one dated list; bring low-stock household items into it with one action.
- **Home routines:** add and edit recurring chores, mark when each is done, and keep the last-completed date when you change its name or cadence.
- **Renewals:** add and edit service and document expiry reminders without storing document files or ID numbers.
- **Collections:** save and edit places, gift ideas, purchases to consider, and other lists for later.
- **Global search and settings:** find tasks, notes and tags, plans, reflections, goals, life-list entries, finance records, household stock and routines, hobbies and practice history, recipes, renewals, collections, inspiration, and photo paths; reorder or hide overview cards to fit your routine.
- **Photo library:** review, reorder, and remove rotation photos. Connect your local repository folder to persist list changes or remove image files.
- **Daily and weekly reviews:** save and revisit short reflections by date, edit past days, and revisit weekly check-ins with wins, lessons, and priorities; switching weeks saves your current edits first.
- **Backup and restore:** download a regular JSON backup or an optional passphrase-encrypted backup, then restore either in another browser. Restore validates the saved sections before replacing browser data and rolls back if a storage write fails. Encrypted backups use AES-GCM with a PBKDF2-derived key; Daymark never stores the passphrase, and forgotten passphrases cannot be recovered.
- **Inspiration:** collect and edit vision board notes, with an optional validated http/https image URL.
- **Life list:** keep separate watch, read, and try lists; edit titles, mark items complete, and remove them.
- **Responsive layout:** sidebar navigation on wide screens and a thumb-friendly bottom bar with a More menu on phones and small tablets.
- **Installable offline shell:** use the install button in Settings when your browser offers it, or choose Install app/Add to Home Screen from the browser menu. After the first successful load, the local interface and up to 12 previously viewed photos (48 MB total; 12 MB per image) can open offline. Larger photos still display online; entries continue to live in this browser.
- **Three themes:** cycle between dark, light, and Photo mode with the top bar switch; your preference is remembered in this browser.
- **Photo mode:** rotate through photos stored in `photos/` on a 60-second interval. Add photos from the Inspiration section or list files in `photos/manifest.json`; the interval can be changed there.
- **Local persistence:** your entries are saved in this browser using `localStorage`.

## Your data and privacy

Daymark stores dashboard content under `daymark-space-v1`; notes use `daymark-notes-v1`, and the theme uses `daymark-theme-v2`. New sections are added with defaults when older browser data is loaded, preserving existing tasks, notes, goals, finance records, and theme preference. If dashboard or notes data cannot be parsed or validated, Daymark pauses saves and offers a recovery copy or validated backup restore before allowing a fresh start. If browser storage rejects a dashboard, Notes, or theme save, a persistent warning offers a backup of the current in-memory data before you reload. The earlier `daymark-theme-v1` value is left untouched. The service worker caches only the same-origin app shell and repository photos; it does not cache or transmit app entries. Daymark has no backend, analytics, Daymark account, or automatic sync. The optional Gmail connection uses Google's OAuth consent only after you configure your own client ID and choose to connect; its short-lived access token and fetched headers remain in memory. The data stays in this browser profile on this device. Home asset attachments live separately in this browser origin IndexedDB storage and are not included in JSON backups; download them individually before moving browsers or clearing site data. Serial numbers entered in the home asset register are included in browser data and backups, so keep backups private. Clearing the browser's site data removes it, and another browser or device will not have a copy. Use **Backup** to download a portable copy before clearing site data or switching browsers. Regular backup files are unencrypted JSON and may include private notes, finance records, and home asset details; store them somewhere private. The optional encrypted backup protects the JSON with AES-GCM and a passphrase-derived key. Daymark does not store or recover that passphrase. Home asset attachments are separate files and are not included in either backup format.

From the Notes section, choose **Export to repo** to save a Markdown snapshot. In browsers with a file save picker, choose this repository's `notes` folder; otherwise the file downloads to your default Downloads folder and you can move it into `notes/`. Export creates a snapshot and does not automatically commit or sync browser edits to GitHub. Notes typed into the app are private to that browser until exported.

The sample tasks, goals, and list entries are starter content. Remove them in the interface or replace them in the `seed` object at the top of `app.js`. New work should preserve the stored data shape or include a migration when changing it.

## Project files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure, labels, and dashboard sections |
| `styles.css` | Base layout, responsive rules, and component styling |
| `premium.css` | Dark-first graphite, rosewood, and liquid-glass theme |
| `photos/` | Personal Photo mode images, manifest, and setup notes |
| `app.js` | Rendering, interactions, starter content, and local persistence |
| `sw.js` and `app-manifest.json` | Installable app metadata and same-origin offline asset caching |
| `daymark-icon.svg` | Local web app icon |
| `icons/daymark-192.png` and `icons/daymark-512.png` | Sized install icons for browsers that require raster app icons |
| `notes/` | Destination for Markdown exports of your notes |
| `docs/PRODUCT_NOTES.md` | Product direction and ideas for future development |
| `docs/DEVELOPMENT_PIPELINE.md` | Current implementation status, verification notes, and next pipeline items |
| `docs/GMAIL_SETUP.md` | Google OAuth setup, consent requirements, and Gmail data boundaries |
| `design/` | Reviewed design guidance and the rules for validating future visual changes |

## Customize the look

Daymark opens in dark mode. The theme switch cycles through dark, light, and Photo mode and remembers your choice in this browser. The light theme uses softened mineral gray instead of stark white. Photo mode uses the image list in `photos/manifest.json`. Its graphite base, warm neutral details, and liquid-glass surfaces are CSS only. System text and Georgia keep the interface local, without external font requests.

Photo uploads use the browser’s local directory picker. Choose the Daymark repository folder to write images into `photos/<category>/` and update the rotation manifest. The permission lasts for the current browser session. If you’re using the hosted GitHub Pages site, select your local clone; then commit and push the written files yourself. The app cannot write to GitHub’s hosted repository directly. Photos committed to a public repository are public. See [`photos/README.md`](photos/README.md) before adding personal images.

Visual changes follow [`design/AGENTS.md`](design/AGENTS.md) and the applicable local skill references. Review those standards before and after each design change; keep their security scope and source notes in [`design/INSTALL_NOTES.md`](design/INSTALL_NOTES.md).

## Email and finance

Gmail is an optional, on-demand browser integration. Configure your own Google OAuth Web client ID in Settings; it is a public identifier, not a client secret. Daymark requests the restricted `gmail.metadata` scope and only asks Gmail for an unread count and recent message headers. Google may require OAuth verification before a public app can use this scope; the setup guide explains the test-user and verification path. No access or refresh token, email header, or message body is written to browser storage or the repo. Other email providers and background inbox checks are not configured.

Finance is manual and local. It does not connect to your bank or verify figures. Recurring bills have a per-month paid checkbox; they do not create transactions automatically. If browser reminders are enabled, upcoming bills can appear in a reminder while the app is open. Bank connections involve sensitive financial data and should be designed with a secure provider and server side token handling.

## Limitations

- Active data is device and browser specific, is not synced, and is not encrypted at rest. You can export it as a passphrase-encrypted backup.
- Vision board image URLs need to be publicly reachable, and some image hosts block embedding.
- Gmail requires the user's own Google Cloud OAuth configuration, an explicit consent action, and an internet connection; tokens and message headers are memory-only. Email integration does not work offline or check mail in the background. Other providers are not connected.
- Timed plans can raise browser notifications ten minutes before they start; bills, household expiry, renewals, and maintenance dates are checked while Daymark is open. Browsers do not promise delivery after the page is closed.
- Finance records are manual and are not financial advice or bank-verified balances.
- This is a starter app, not a hosted service. Publishing it makes the static page public, but each visitor's local data remains in their own browser.

See [Product notes](docs/PRODUCT_NOTES.md) for a suggested roadmap and content structure.
