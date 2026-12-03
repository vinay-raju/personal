# Daymark

Daymark is a personal home page for the small and big things that make up your life: daily tasks, work and home errands, goals, books and films, ideas to try, and a vision board. It is designed to feel calm and useful rather than like another work project.

## Run it

Daymark is a static website with no build step and no dependencies.

1. Download or clone this repository.
2. Open `index.html` in a recent browser.

For a local web server, run `python -m http.server 8000` from the project folder and visit `http://localhost:8000`. Any static file server works. There is no account or backend to configure.

## What is included

- **Overview:** a daily snapshot, quick task entry, goal progress, focus note, and rotating reminders.
- **My tasks:** add personal, work, and home tasks; filter by category; mark complete; and remove tasks.
- **Notes:** write, edit, search, and delete longer notes in a collection separate from tasks and goals.
- **Notes organization:** add comma separated tags, search them, or filter the collection by tag.
- **Goals:** organize intentions by daily, weekly, monthly, quarterly, and yearly rhythm. Check goals off to update progress bars.
- **Finance:** manually log income and expenses, set monthly and category spending limits, track recurring bills by month, and follow savings goals. Choose INR, USD, EUR, or GBP.
- **Plans and routines:** save dated events and daily, weekly, or monthly reminders; view the next 30 days.
- **Weekly review:** keep a dated check-in with wins, lessons, and priorities for the coming week.
- **Backup and restore:** download a JSON backup or restore it in another browser. Restoring replaces the current browser data.
- **Inspiration:** collect vision board notes and optionally attach an image by URL.
- **Life list:** keep separate watch, read, and try lists; mark items complete and remove them.
- **Responsive layout:** sidebar navigation on wide screens and a compact navigation bar on phones.
- **Dark mode:** use the switch in the top bar; your preference is remembered in this browser.
- **Local persistence:** your entries are saved in this browser using `localStorage`.

## Your data and privacy

Daymark stores dashboard content in this browser under `daymark-space-v1`; notes use their own `daymark-notes-v1` local storage key and the theme uses `daymark-theme-v2`. The earlier `daymark-theme-v1` value is left untouched. There is no server, analytics, sign-in, or automatic sync. The data stays in the browser profile on this device. Clearing the browser's site data removes it, and another browser or device will not have a copy. Use **Backup** to download a portable copy before clearing site data or switching browsers. Backup files include private notes and finance records; keep them somewhere private.

From the Notes section, choose **Export to repo** to save a Markdown snapshot. In browsers with a file save picker, choose this repository's `notes` folder; otherwise the file downloads to your default Downloads folder and you can move it into `notes/`. Export creates a snapshot and does not automatically commit or sync browser edits to GitHub. Notes typed into the app are private to that browser until exported.

The sample tasks, goals, and list entries are starter content. Remove them in the interface or replace them in the `seed` object at the top of `app.js`. New work should preserve the stored data shape or include a migration when changing it.

## Project files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure, labels, and dashboard sections |
| `styles.css` | Base layout, responsive rules, and component styling |
| `premium.css` | Dark-first graphite, rosewood, and liquid-glass theme |
| `app.js` | Rendering, interactions, starter content, and local persistence |
| `notes/` | Destination for Markdown exports of your notes |
| `docs/PRODUCT_NOTES.md` | Product direction and ideas for future development |
| `design/` | Reviewed design guidance and the rules for validating future visual changes |

## Customize the look

Daymark opens in dark mode. The switch remembers your next choice in this browser. The light theme uses softened mineral gray instead of stark white. Its graphite base, muted rosewood accents, and liquid-glass surfaces are CSS only. System text and Georgia keep the interface local, without external font requests.

Visual changes follow [`design/AGENTS.md`](design/AGENTS.md) and the applicable local skill references. Review those standards before and after each design change; keep their security scope and source notes in [`design/INSTALL_NOTES.md`](design/INSTALL_NOTES.md).

## Email and finance

The inbox card is a placeholder and does not read email. Connecting an inbox requires a service, OAuth consent, a secure backend for credentials, and clear choices about which messages to display. Do not put email credentials or API keys in `app.js`.

Finance is manual and local. It does not connect to your bank or verify figures. Recurring bills are reminders with a per-month paid checkbox; the app does not automatically add transactions or send alerts. Bank connections involve sensitive financial data and should be designed with a secure provider and server side token handling.

## Limitations

- Data is device and browser specific; it is not synced or encrypted by this app.
- Vision board image URLs need to be publicly reachable, and some image hosts block embedding.
- The email card is informational only; no email integration is configured.
- Calendar routines are shown in the app; they do not trigger operating system notifications.
- Finance records are manual and are not financial advice or bank-verified balances.
- This is a starter app, not a hosted service. Publishing it makes the static page public, but each visitor's local data remains in their own browser.

See [Product notes](docs/PRODUCT_NOTES.md) for a suggested roadmap and content structure.
