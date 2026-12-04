# Daymark: product notes

## Intent

Daymark is a personal dashboard that makes it easier to see what needs attention and keep a little room for the life outside a task list. It should stay personal, quiet, and quick to update. Daily planning and longer term hopes belong beside each other without competing for attention.

## Current sections

| Section | Job | Current content |
| --- | --- | --- |
| Overview | Orient the day | Open tasks, period-based goal progress, daily focus, calendar plans, and due routines |
| Inbox | Check email intentionally | Optional on-demand Gmail unread count and five recent sender/subject/date headers with the restricted metadata scope; no body or attachment access, tokens/results are memory-only |
| My tasks | Capture and finish commitments | Personal, work, and home categories, editable task details, optional due dates, overdue labels, and date reminders |
| Goals | Turn intentions into a rhythm | Editable daily, weekly, monthly, quarterly, yearly goals with progress that rolls over at period boundaries |
| Inspiration | Keep visual and written reminders close | Editable notes with optional validated http/https image URLs |
| Life list | Keep media and activities to revisit | Separate watch, read, and try lists with editable titles and completion status |
| Notes | Keep working thoughts | Searchable notes with tags |
| Finance | Track a personal monthly snapshot | Editable transactions, category and monthly limits, editable recurring bills with duplicate-safe payment recording and reviewed bulk paste import, editable savings goals, reviewed transaction CSV imports with duplicate review, and grocery receipt totals |
| Plans & routines | Keep upcoming plans visible | Editable dated plans with place, people, prep, repeats, and optional browser reminders for plans, home dates, errands, tasks, bills, and hobby targets |
| Errands | Remember out-of-home tasks | Editable dated pickups, shopping, returns, appointments, with low-stock items sent from Home management |
| Home management | Keep household stock, routines, and upkeep visible | Editable repairs preserve completion history and existing Finance entries; editable area-based inventory with partial-use adjustments, minimum quantities, expiry dates, optional user-entered ingredient density, reviewed CSV or tab-separated grocery and receipt paste imports with compatible-unit conversion, restock list, expense logging, editable daily routine checks, repairs, editable seasonal templates, preset or custom maintenance schedules, plus an editable local asset register with purchase dates, model, optional serial, support link, warranty reminders, linked service history with per-visit notes, and device-local IndexedDB attachments |
| Hobbies | Support learning over time | Editable hobby paths, editable practice session history, minutes, editable milestones, notes, validated learning links, editable long-running project details with preserved checkpoint progress, and reusable user-authored project plans |
| Cookbook | Keep recipes and kitchen context together | Editable recipes, personal notes, ratings, per-recipe substitutions, made/try status, quantity-aware pantry matching for compatible units, user-entered density for mass/volume matching (never guessed), combined stock rows, uncertain-unit review, and an editable seven-day meal plan with shortages sent to errands |
| Renewals | Keep expiry dates on the radar | Renewal dates, urgency sorting, and low-sensitivity notes |
| Collections | Save ideas for later | Editable places, gift ideas, purchases, research, and custom notes |
| Search & settings | Make the personal space easier to use | Cross-section local search, overview card visibility and ordering, browser reminder controls |
| Photo mode library | Keep the rotation personal | Upload, list, reorder, and remove files in the selected repository folder |
| Daily and weekly review | Close the day and choose priorities | A daily win and tomorrow note saved and revisited by date, plus revisitable reviews for each Monday through Sunday week |
| Backup | Move or protect local data | Regular JSON export/restore plus optional passphrase-encrypted JSON export/restore; home asset files remain separate |
| Mobile shell | Use Daymark on phones and small tablets | Thumb-friendly bottom navigation, a More menu, safe-area spacing, responsive section layouts, and an installable offline app shell |

## Further ideas

1. **Receipts and bills:** receipt photos can use optional browser-native OCR, with editable rows and the existing explicit confirmation before anything updates stock or Finance. The capability is not available in every browser and recognition still needs human checking. Receipt CSV/TSV paste remains available; totals, discounts, and taxes are not inferred. Recurring bill lists can be pasted and reviewed before adding reminders.
2. **Home maintenance:** consider warranty document/photo attachments. Asset purchase dates, make/model, support links, warranty reminders, and linked service history with optional per-visit notes are available.
3. **Hobby learning plans:** consider optional dated phases or recurring practice prompts; reusable user-authored checkpoint templates are now available.
4. **Cookbook matching:** broaden unit-aware matching and substitutions beyond the current per-recipe alternatives; density is accepted only when entered by the user, and incomparable units without that value remain uncertain.
5. **Privacy and sync:** design optional multi-device sync with explicit account and data controls; do not put tokens or secrets in the static site.
6. **Email thoughtfully:** optional Gmail metadata access is implemented as a user-initiated browser OAuth flow with no stored access/refresh token. Other providers and background delivery need separate provider and secure architecture choices; Gmail's restricted scope may require Google OAuth verification for public use.
7. **Calendar delivery:** use a background-capable reminder service only if reliable delivery after the page closes is needed. Current browser reminders run only while the page is open.

## Content ideas

- **Daily:** top priority, meals, movement, water, short journal, and a shutdown note.
- **Weekly:** work deliverables, household reset, meal plan, and a weekly reflection.
- **Monthly:** budget review, subscriptions, birthdays, and personal project checkpoint.
- **Quarterly:** reset priorities, review progress, plan time off, and choose what to stop doing.
- **Yearly:** themes, trips, learning, relationships, and a year-end reflection.
- **Collections:** books, films, places, recipes, hobbies, gift ideas, and things to research.

Keep optional areas optional. Avoid turning every idea into a daily obligation.

## Design principles

- Put the next useful action near the top.
- Make progress visible without treating incomplete goals as failure.
- Keep work and personal entries easy to tell apart.
- Use concise labels and provide a clear empty state.
- Make the layout work with keyboard, touch, small screens, and reduced motion.
- Use familiar local fonts, warm paper colors, and restrained decoration; avoid stock dashboard gradients and external font dependencies.
- Treat email and finance as sensitive integrations, not just another card.

## Data shape

The browser stores dashboard data under `daymark-space-v1`, notes separately under `daymark-notes-v1`, and the theme under `daymark-theme-v2`. A backup file bundles all three:

```json
{
  "tasks": [{ "id": 1, "text": "Plan the week", "category": "Personal", "done": false }],
  "goals": [{ "id": 1, "period": "Weekly", "text": "Move three times", "done": false }],
  "vision": [{ "id": 1, "text": "More slow mornings", "tag": "HOW I WANT TO FEEL", "image": "" }],
  "life": [{ "id": 1, "kind": "Books", "text": "A book to read", "done": false }],
  "finance": { "transactions": [], "budgets": {}, "categoryBudgets": {}, "bills": [], "paidBills": {}, "savings": [], "currency": "INR" },
  "calendar": [],
  "errands": [],
  "reviews": {},
  "dailyReviews": {},
  "inventory": [],
  "hobbies": [],
  "hobbyProjectTemplates": [],
  "recipes": [],
  "mealPlan": [],
  "homeRoutines": [],
  "homeMaintenance": [],
  "homeMaintenanceTemplates": [],
  "homeAssets": [],
  "documents": [],
  "collections": [],
  "settings": { "notificationsEnabled": false, "dashboardHidden": [], "dashboardOrder": [] },
  "focus": ""
}
```

Notes have `title`, `body`, `tags`, and `updatedAt`. Tasks may carry an optional `dueDate`; older task entries without it remain valid. Goal entries can carry `completedAt` so their progress resets on the matching period boundary. Added arrays (including `errands`, `homeMaintenanceTemplates`, `homeAssets`, and `hobbyProjectTemplates`) and objects (including `dailyReviews`) are initialized when older local data is loaded. Inventory records may optionally carry an explicitly entered ingredient density in grams per millilitre; older records need no migration. Home asset records may include purchase date, make/model, optional serial, support URL, warranty expiry, and notes; they participate in search and date reminders. Maintenance records can optionally reference an asset with `assetId`; completed service dates are appended to `completionHistory`, while legacy `lastCompletedAt` or `doneAt` values remain visible as fallback history. Hobby paths may have `projects`, each with a target, notes, and independently checkable `checkpoints`; reusable project templates copy their checkpoint names into each new project so later template changes do not change active work. Restoring either regular or passphrase-encrypted JSON backup replaces local data after in-app validation and confirmation. Encrypted backups use a versioned AES-GCM envelope with PBKDF2-SHA-256 key derivation; the passphrase is never persisted. Daily review keys use local calendar dates; weekly review keys use the Monday date for the week. Bills have a paid marker for each selected month. Importing a bill adds a reminder only; explicitly recording a payment creates a linked Finance expense for that bill and month.

Home asset file attachments are stored in a separate origin-local IndexedDB database rather than in the JSON payload. They are not synced, cached by the service worker, or written into the repository. Download each attachment separately before moving browsers or clearing site data.

If the schema changes, update the storage version and provide a migration or export path so existing entries are not silently lost.
