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
- **Goals:** organize intentions by daily, weekly, monthly, quarterly, and yearly rhythm. Check goals off to update progress bars.
- **Inspiration:** collect vision board notes and optionally attach an image by URL.
- **Life list:** keep separate watch, read, and try lists; mark items complete and remove them.
- **Responsive layout:** sidebar navigation on wide screens and a compact navigation bar on phones.
- **Local persistence:** your entries are saved in this browser using `localStorage`.

## Your data and privacy

Daymark stores its content in this browser under the `daymark-space-v1` local storage key. There is no server, analytics, sign-in, or automatic sync. The data stays in the browser profile on this device. Clearing the browser's site data removes it, and another browser or device will not have a copy. Export or back up your data before clearing site data if you want to keep it.

The sample tasks, goals, and list entries are starter content. Remove them in the interface or replace them in the `seed` object at the top of `app.js`. New work should preserve the stored data shape or include a migration when changing it.

## Project files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure, labels, and dashboard sections |
| `styles.css` | Colors, layout, responsive rules, and visual design |
| `app.js` | Rendering, interactions, starter content, and local persistence |
| `docs/PRODUCT_NOTES.md` | Product direction and ideas for future development |

## Customize the look

Edit the CSS variables at the start of `styles.css` to adjust the colors. The current type uses DM Sans and Playfair Display from Google Fonts, with the browser's sans-serif fallback if those fonts are unavailable. Change the font links in `index.html` to use other typefaces or remove the external font connection.

## Email and finance

The inbox card is a placeholder and does not read email. Connecting an inbox requires a service, OAuth consent, a secure backend for credentials, and clear choices about which messages to display. Do not put email credentials or API keys in `app.js`.

There is not yet a finance section. A useful first version could track monthly budgets or manually entered savings goals without connecting a bank. Bank connections involve sensitive financial data and should be designed with a secure provider and server side token handling.

## Limitations

- Data is device and browser specific; it is not synced or encrypted by this app.
- Vision board image URLs need to be publicly reachable, and some image hosts block embedding.
- The email card is informational only; no email integration is configured.
- This is a starter app, not a hosted service. Publishing it makes the static page public, but each visitor's local data remains in their own browser.

See [Product notes](docs/PRODUCT_NOTES.md) for a suggested roadmap and content structure.
