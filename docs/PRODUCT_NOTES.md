# Daymark: product notes

## Intent

Daymark is a personal dashboard that makes it easier to see what needs attention and keep a little room for the life outside a task list. It should stay personal, quiet, and quick to update. Daily planning and longer term hopes belong beside each other without competing for attention.

## Current sections

| Section | Job | Current content |
| --- | --- | --- |
| Overview | Orient the day | Open tasks, goal progress, daily focus, reminder |
| My tasks | Capture and finish commitments | Personal, work, and home categories |
| Goals | Turn intentions into a rhythm | Daily, weekly, monthly, quarterly, yearly goals |
| Inspiration | Keep visual and written reminders close | Notes with optional image URLs |
| Notes | Keep working thoughts | Searchable notes with tags |
| Finance | Track a personal monthly snapshot | Transactions, category and monthly limits, bills, savings goals |
| Plans & routines | Keep upcoming plans visible | One time events and daily, weekly, or monthly repeats |
| Weekly review | Reflect and choose priorities | One saved review per Monday through Sunday week |
| Backup | Move or protect local data | JSON export and restore |

## Further ideas

1. **Personalize:** replace starter content, colors, quote, and vision board notes.
2. **Email thoughtfully:** decide what belongs on the dashboard (for example, unread count and selected senders). Use OAuth, request the minimum permissions, and keep tokens on a server.
3. **Optional sync:** choose an authentication and database approach, then migrate local data with explicit user control.
4. **Calendar notifications:** add reminders only after choosing a reliable notification mechanism and asking the user which reminders they want.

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

The browser stores dashboard data under `daymark-space-v1`, notes separately under `daymark-notes-v1`, and the theme under `daymark-theme-v1`. A backup file bundles all three:

```json
{
  "tasks": [{ "id": 1, "text": "Plan the week", "category": "Personal", "done": false }],
  "goals": [{ "id": 1, "period": "Weekly", "text": "Move three times", "done": false }],
  "vision": [{ "id": 1, "text": "More slow mornings", "tag": "HOW I WANT TO FEEL", "image": "" }],
  "life": [{ "id": 1, "kind": "Books", "text": "A book to read", "done": false }],
  "finance": { "transactions": [], "budgets": {}, "categoryBudgets": {}, "bills": [], "paidBills": {}, "savings": [], "currency": "INR" },
  "calendar": [],
  "reviews": {},
  "focus": ""
}
```

Notes have `title`, `body`, `tags`, and `updatedAt`. Restoring a JSON backup replaces local data after an in-app confirmation. Weekly review keys use the Monday date for the week. Bills are recurring reminders with a separate paid flag per selected month; they do not create bank transactions or notifications.

If the schema changes, update the storage version and provide a migration or export path so existing entries are not silently lost.
