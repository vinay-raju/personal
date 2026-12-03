const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const KEY = 'daymark-space-v1';
const seed = {
  tasks: [
    { id: 1, text: 'Plan the week ahead', category: 'Personal', done: false },
    { id: 2, text: 'Send project update', category: 'Work', done: false },
    { id: 3, text: 'Pick up a few groceries', category: 'Home', done: true }
  ],
  goals: [
    { id: 1, period: 'Daily', text: 'Take a proper lunch break', done: false },
    { id: 2, period: 'Daily', text: 'Read for 20 minutes', done: true },
    { id: 3, period: 'Weekly', text: 'Move my body three times', done: false },
    { id: 4, period: 'Weekly', text: 'Call someone I love', done: false },
    { id: 5, period: 'Monthly', text: 'Try a new recipe', done: false },
    { id: 6, period: 'Quarterly', text: 'Review my spending', done: false },
    { id: 7, period: 'Yearly', text: 'Take a proper holiday', done: false }
  ],
  vision: [
    { id: 1, text: 'A home that feels like a deep breath', tag: 'THE EVERYDAY' },
    { id: 2, text: 'More slow mornings, less rushing', tag: 'HOW I WANT TO FEEL' },
    { id: 3, text: 'A little adventure somewhere new', tag: 'SOMETHING TO LOOK FORWARD TO' }
  ],
  life: [
    { id: 1, kind: 'Movies', text: 'The Grand Budapest Hotel', done: false },
    { id: 2, kind: 'Books', text: 'The Creative Act — Rick Rubin', done: false },
    { id: 3, kind: 'Try', text: 'Take a pottery class', done: false }
  ],
  focus: '',
  finance: { transactions: [], budgets: {}, categoryBudgets: {}, savings: [], bills: [], paidBills: {}, currency: 'INR' },
  calendar: [],
  reviews: {}
};
let data;
try { const stored = JSON.parse(localStorage.getItem(KEY) || '{}'); data = { ...structuredClone(seed), ...stored, finance: { ...seed.finance, ...(stored.finance || {}) } }; } catch { data = structuredClone(seed); }
const NOTES_KEY = 'daymark-notes-v1';
const THEME_KEY = 'daymark-theme-v2';
let notes = [];
try { notes = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]'); if (!Array.isArray(notes)) notes = []; } catch { notes = []; }
let editingNoteId = null;
let taskFilter = 'all';
let lifeFilter = 'Movies';
const reminders = ['You are allowed to take things one day at a time.', 'Rest is part of the plan.', 'You can begin again at any moment.', 'Small steps count. You count.'];

function save() { localStorage.setItem(KEY, JSON.stringify(data)); }
function localDate(value = new Date()) { const year = value.getFullYear(), month = String(value.getMonth() + 1).padStart(2, '0'), day = String(value.getDate()).padStart(2, '0'); return `${year}-${month}-${day}`; }
function toast(message) {
  const node = $('#toast'); node.textContent = message; node.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('show'), 2300);
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function safeImageURL(value) {
  try {
    const url = new URL(String(value), window.location.href);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}
function renderHome() {
  const total = data.tasks.length;
  const done = data.tasks.filter(task => task.done).length;
  const percent = total ? Math.round(done / total * 100) : 0;
  $('#home-task-percent').textContent = `${percent}%`;
  $('#home-task-count').textContent = `${done} of ${total} ${total === 1 ? 'task' : 'tasks'} complete`;
  $('#home-task-orbit').style.setProperty('--progress', `${percent}%`);
  $('#home-task-orbit').setAttribute('aria-valuenow', percent);
}
function renderTasks() {
  renderHome();
  const open = data.tasks.filter(task => !task.done);
  $('#nav-task-count').textContent = open.length;
  $('#task-preview').innerHTML = open.slice(0, 4).map(task => taskMarkup(task, false)).join('') || '<div class="empty-state">All clear for now. Enjoy the breathing room.</div>';
  const filtered = data.tasks.filter(task => taskFilter === 'all' || task.category === taskFilter);
  $('#all-tasks').innerHTML = filtered.length ? filtered.map(task => taskMarkup(task, true)).join('') : '<div class="empty-state">Nothing here yet. Add a task when you’re ready.</div>';
  $('#task-summary').textContent = `${open.length} to do · ${data.tasks.length - open.length} done`;
}
function taskMarkup(task, deletable) {
  return `<div class="task-row ${task.done ? 'completed' : ''}"><input class="task-check" type="checkbox" data-task="${task.id}" ${task.done ? 'checked' : ''} aria-label="Mark ${escapeHtml(task.text)} complete"><span class="task-name">${escapeHtml(task.text)}</span><span class="task-tag">${escapeHtml(task.category)}</span>${deletable ? `<button class="delete-task" data-delete-task="${task.id}" aria-label="Delete task">×</button>` : ''}</div>`;
}
const periods = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly'];
const icons = { Daily: '☀', Weekly: '◷', Monthly: '✿', Quarterly: '↗', Yearly: '✧' };
function renderGoals() {
  const goalItems = period => data.goals.filter(goal => goal.period === period);
  const goalHtml = period => {
    const items = goalItems(period), done = items.filter(item => item.done).length;
    const percent = items.length ? Math.round(done / items.length * 100) : 0;
    return `<article class="panel period-card"><div class="period-title"><span class="period-icon" aria-hidden="true">${icons[period]}</span><div><h3>${period}</h3><p>${period === 'Daily' ? 'A little intention for today' : `Keep moving at your own pace`}</p></div></div>${items.length ? `<div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div>${items.map(goal => `<div class="period-goal"><input class="task-check" type="checkbox" data-goal="${goal.id}" ${goal.done ? 'checked' : ''} aria-label="Complete ${escapeHtml(goal.text)}"><span class="goal-text ${goal.done ? 'completed' : ''}">${escapeHtml(goal.text)}</span><button class="goal-meter" type="button" data-remove-goal="${goal.id}" aria-label="Remove goal: ${escapeHtml(goal.text)}" title="Remove goal">×</button></div>`).join('')}` : `<div class="empty-state">No ${period.toLowerCase()} goals yet. Add one when you're ready.</div>`}</article>`;
  };
  $('#goal-periods').innerHTML = periods.map(goalHtml).join('');
  const preview = [...data.goals].slice(0, 3);
  $('#goal-preview').innerHTML = preview.length ? preview.map(g => {
    const items = goalItems(g.period), pct = Math.round(items.filter(item => item.done).length / items.length * 100);
    return `<div class="goal-item"><div class="goal-line"><span>${escapeHtml(g.text)}</span><span>${pct}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div></div>`;
  }).join('') : '<div class="empty-state">Add a goal to get started.</div>';
}
function renderVision() {
  $('#vision-grid').innerHTML = data.vision.length ? data.vision.map(item => { const image = safeImageURL(item.image); return `<article class="vision-card">${image ? `<img src="${escapeHtml(image)}" alt="" width="640" height="400" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '<span class="vision-spark" aria-hidden="true">✳</span>'}<button class="vision-delete" type="button" data-delete-vision="${item.id}" aria-label="Remove inspiration: ${escapeHtml(item.text)}">×</button><p>${escapeHtml(item.text)}</p><small>${escapeHtml(item.tag || 'A LITTLE INSPIRATION')}</small></article>`; }).join('') : '<div class="life-empty">Your board is waiting for a little inspiration.</div>';
}
function renderLife() {
  const items = data.life.filter(item => item.kind === lifeFilter);
  $('#life-list').innerHTML = items.length ? items.map(item => `<div class="life-item ${item.done ? 'done' : ''}"><input class="task-check" type="checkbox" data-life="${item.id}" ${item.done ? 'checked' : ''} aria-label="Mark ${escapeHtml(item.text)} complete"><span class="life-name">${escapeHtml(item.text)}</span><button class="delete-task" data-delete-life="${item.id}" aria-label="Remove from list">×</button></div>`).join('') : '<div class="life-empty">Nothing on your list yet. Add a book, a film, or something new to try.</div>';
}
function renderNotes() {
  const query = ($('#notes-search')?.value || '').trim().toLowerCase();
  const selectedTag = $('#note-tag-filter')?.value || 'all';
  const tags = [...new Set(notes.flatMap(note => note.tags || []))].sort((a, b) => a.localeCompare(b));
  $('#note-tag-filter').innerHTML = `<option value="all">All tags</option>${tags.map(tag => `<option value="${escapeHtml(tag)}">${escapeHtml(tag)}</option>`).join('')}`;
  $('#note-tag-filter').value = tags.includes(selectedTag) ? selectedTag : 'all';
  const filtered = notes.filter(note => `${note.title} ${note.body} ${(note.tags || []).join(' ')}`.toLowerCase().includes(query) && (selectedTag === 'all' || (note.tags || []).includes(selectedTag)));
  $('#notes-count').textContent = `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`;
  $('#notes-list').innerHTML = filtered.length ? filtered.map(note => `<article class="panel saved-note"><div class="saved-note-top"><time>${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(note.updatedAt))}</time><div><button class="note-action" data-edit-note="${note.id}">Edit</button><button class="note-action delete-note" data-delete-note="${note.id}">Delete</button></div></div><h3>${escapeHtml(note.title)}</h3><p>${escapeHtml(note.body).replace(/\n/g, '<br>')}</p>${(note.tags || []).length ? `<div class="note-tags">${note.tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join('')}</div>` : ''}</article>`).join('') : `<div class="life-empty">${query || selectedTag !== 'all' ? 'No notes match those filters.' : 'Your notes will show up here. Start with a thought you want to keep.'}</div>`;
}
function saveNotes() { localStorage.setItem(NOTES_KEY, JSON.stringify(notes)); }
async function exportNotes() {
  const markdown = `# Daymark Notes\n\nExported ${new Date().toLocaleString()}\n\n${notes.length ? notes.map(note => `## ${note.title}\n\n_${new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(note.updatedAt))}_${(note.tags || []).length ? `\n\nTags: ${(note.tags || []).join(', ')}` : ''}\n\n${note.body}`).join('\n\n---\n\n') : '_No notes yet._'}\n`;
  try {
    if (window.showSaveFilePicker) {
      const handle = await window.showSaveFilePicker({ suggestedName: 'daymark-notes.md', types: [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }] });
      const writable = await handle.createWritable(); await writable.write(markdown); await writable.close();
    } else {
      const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' })); link.download = 'daymark-notes.md'; link.click(); URL.revokeObjectURL(link.href);
    }
    toast('Notes exported. Save the file in this repo’s notes folder.');
  } catch (error) { if (error.name !== 'AbortError') toast('Could not export notes. Try again.'); }
}
const money = amount => new Intl.NumberFormat('en-IN', { style: 'currency', currency: data.finance.currency || 'INR', maximumFractionDigits: 2 }).format(Number(amount) || 0);
function renderFinance() {
  const month = $('#finance-month').value || new Date().toISOString().slice(0, 7), transactions = data.finance.transactions.filter(item => item.date?.startsWith(month));
  $('#finance-currency').value = data.finance.currency || 'INR';
  const expenses = transactions.filter(item => item.type === 'expense').reduce((sum, item) => sum + Number(item.amount), 0);
  const income = transactions.filter(item => item.type === 'income').reduce((sum, item) => sum + Number(item.amount), 0);
  $('#finance-summary').innerHTML = `<article class="panel"><span>Income</span><strong>${money(income)}</strong></article><article class="panel"><span>Spent</span><strong>${money(expenses)}</strong></article><article class="panel"><span>Difference</span><strong>${money(income - expenses)}</strong></article>`;
  $('#budget-amount').value = data.finance.budgets[month] ?? '';
  const budget = Number(data.finance.budgets[month]) || 0, pct = budget ? Math.min(100, Math.round(expenses / budget * 100)) : 0;
  $('#budget-progress').innerHTML = budget ? `<div class="budget-line"><span>${money(expenses)} of ${money(budget)} used</span><span>${pct}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${expenses > budget ? '#bd7375' : ''}"></div></div><p class="budget-remaining">${expenses > budget ? `${money(expenses - budget)} over budget` : `${money(budget - expenses)} left`}</p>` : '<p class="empty-state">Set a spending limit to see your monthly progress.</p>';
  const monthBudgets = Object.entries(data.finance.categoryBudgets || {}).filter(([key]) => key.startsWith(`${month}|`));
  $('#category-budgets').innerHTML = monthBudgets.map(([key, limit]) => { const category = key.slice(month.length + 1), used = transactions.filter(item => item.type === 'expense' && (item.category || '').toLowerCase() === category.toLowerCase()).reduce((sum, item) => sum + Number(item.amount), 0), progress = Math.min(100, Math.round(used / limit * 100)); return `<div class="category-budget-row"><div class="budget-line"><span>${escapeHtml(category)} · ${money(used)} / ${money(limit)}</span><button class="note-action delete-note" data-delete-category-budget="${escapeHtml(key)}">Remove</button></div><div class="progress-track"><div class="progress-fill" style="width:${progress}%;background:${used > limit ? '#bd7375' : ''}"></div></div></div>`; }).join('');
  $('#transactions-list').innerHTML = transactions.length ? [...transactions].reverse().map(item => `<div class="transaction-row"><div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.category || 'Uncategorized')} · ${item.date}</small></div><span class="transaction-amount ${item.type}">${item.type === 'income' ? '+' : '−'}${money(item.amount)}</span><button class="delete-task" data-delete-transaction="${item.id}" aria-label="Delete transaction">×</button></div>`).join('') : '<div class="empty-state">No transactions for this month yet.</div>';
  $('#savings-list').innerHTML = data.finance.savings.length ? data.finance.savings.map(goal => { const pct = Math.min(100, Math.round(Number(goal.saved) / Number(goal.target) * 100)); return `<div class="savings-item"><div class="savings-line"><strong>${escapeHtml(goal.name)}</strong><span>${money(goal.saved)} / ${money(goal.target)}</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><div class="savings-actions"><span>${pct}% saved</span><button class="note-action" data-contribute="${goal.id}">＋ Add savings</button><button class="note-action delete-note" data-delete-savings="${goal.id}">Remove</button></div></div>`; }).join('') : '<div class="empty-state">Add a savings goal to track progress.</div>';
  $('#bills-list').innerHTML = (data.finance.bills || []).length ? data.finance.bills.map(bill => { const paymentKey = `${month}:${bill.id}`, paid = Boolean(data.finance.paidBills?.[paymentKey]); return `<div class="bill-row"><label><input type="checkbox" data-bill-paid="${bill.id}" ${paid ? 'checked' : ''}><span class="bill-name ${paid ? 'paid' : ''}">${escapeHtml(bill.name)}</span></label><span>${money(bill.amount)}${bill.day ? ` · day ${bill.day}` : ''}</span><button class="note-action delete-note" data-delete-bill="${bill.id}">Remove</button></div>`; }).join('') : '<div class="empty-state">Add recurring bills to track monthly payments.</div>';
}
function nextEvent(event) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let date = new Date(`${event.date}T00:00:00`); if (Number.isNaN(date.getTime())) return null;
  if (event.repeat === 'daily' && date < today) date = today;
  if (event.repeat === 'weekly') while (date < today) date.setDate(date.getDate() + 7);
  if (event.repeat === 'monthly') { while (date < today) { const day = date.getDate(); date.setDate(1); date.setMonth(date.getMonth() + 1); date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate())); } }
  return date;
}
function renderCalendar() {
  const now = new Date(); now.setHours(0, 0, 0, 0); const limit = new Date(now); limit.setDate(limit.getDate() + 30);
  const upcoming = data.calendar.map(event => ({ ...event, next: nextEvent(event) })).filter(event => event.next && event.next <= limit).sort((a, b) => a.next - b.next);
  $('#upcoming-events').innerHTML = upcoming.length ? upcoming.map(event => `<div class="event-row"><div class="event-date"><strong>${new Intl.DateTimeFormat('en', { day: '2-digit' }).format(event.next)}</strong><span>${new Intl.DateTimeFormat('en', { month: 'short' }).format(event.next)}</span></div><div class="event-info"><strong>${escapeHtml(event.name)}</strong><small>${event.time ? escapeHtml(event.time) + ' · ' : ''}${event.repeat === 'none' ? 'One time' : `Repeats ${event.repeat}`}</small></div><button class="delete-task" data-delete-event="${event.id}" aria-label="Delete event">×</button></div>`).join('') : '<div class="empty-state">Nothing scheduled in the next 30 days. Add a plan or routine.</div>';
}
function weekInfo(date = new Date()) {
  const start = new Date(date); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start); end.setDate(end.getDate() + 6);
  const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  return { key, start, end };
}
function renderReview() {
  const week = weekInfo(), review = data.reviews[week.key] || {};
  $('#review-week-label').textContent = `${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(week.start)} – ${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(week.end)} · Look back gently. Pick a direction for the week ahead.`;
  $('#review-wins').value = review.wins || ''; $('#review-learned').value = review.learned || ''; $('#review-next').value = review.next || '';
  $('#review-saved-label').textContent = review.updatedAt ? `Last saved ${new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(review.updatedAt))}` : 'This review is saved in this browser.';
}
function render() { renderTasks(); renderGoals(); renderVision(); renderLife(); renderNotes(); renderFinance(); renderCalendar(); renderReview(); }
function navigate(view) {
  const target = document.getElementById(`view-${view}`); if (!target) return;
  $$('.view').forEach(section => section.classList.toggle('active-view', section === target));
  $$('.nav-link').forEach(link => {
    const active = link.dataset.view === view;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const label = { home: 'Overview', tasks: 'My tasks', notes: 'Notes', goals: 'Goals', finance: 'Finance', calendar: 'Calendar', review: 'Weekly review', backup: 'Backup', inspiration: 'Inspiration', life: 'Life list' }[view];
  $('#breadcrumb-current').textContent = label; history.replaceState(null, '', `#${view}`); window.scrollTo(0, 0);
}
function addTask(text, category = 'Personal') { data.tasks.unshift({ id: Date.now(), text: text.trim(), category, done: false }); save(); renderTasks(); }
function addGoal() {
  const text = prompt('What goal would you like to work toward?'); if (!text?.trim()) return;
  const period = prompt('Choose a rhythm: Daily, Weekly, Monthly, Quarterly, or Yearly', 'Weekly');
  if (!period) return;
  const normalized = periods.find(item => item.toLowerCase() === period.trim().toLowerCase());
  if (!normalized) { toast('Choose Daily, Weekly, Monthly, Quarterly, or Yearly.'); return; }
  data.goals.push({ id: Date.now(), period: normalized, text: text.trim(), done: false }); save(); renderGoals(); toast('Goal added. One step at a time.');
}
function addVision() {
  const text = prompt('What would you like to remember, dream about, or make space for?'); if (!text?.trim()) return;
  const image = prompt('Optional: paste an image URL, or leave blank.');
  data.vision.unshift({ id: Date.now(), text: text.trim(), image: image?.trim() || '', tag: 'A little inspiration' }); save(); renderVision();
}
function addLife() {
  const text = prompt(`Add something to your ${lifeFilter.toLowerCase()} list:`); if (!text?.trim()) return;
  data.life.push({ id: Date.now(), kind: lifeFilter, text: text.trim(), done: false }); save(); renderLife();
}
$('#today-date').textContent = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
$('#focus-input').value = data.focus;
$('#finance-month').value = localDate().slice(0, 7);
$('#transaction-date').value = localDate();
$('#event-date').value = localDate();
function setTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#212121' : '#d2d1ce';
  $('#theme-icon').textContent = dark ? '☀' : '☾';
  $('#theme-toggle').setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} mode`);
  $('#theme-toggle').setAttribute('aria-pressed', String(dark));
  $('#theme-toggle').title = `Switch to ${dark ? 'light' : 'dark'} mode`;
  $('.theme-label').textContent = dark ? 'Light mode' : 'Dark mode';
}
setTheme(localStorage.getItem(THEME_KEY) || 'dark');
render();

document.addEventListener('click', event => {
  const nav = event.target.closest('[data-view]');
  if (nav && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); navigate(nav.dataset.view); }
  const filter = event.target.closest('[data-filter]');
  if (filter) { taskFilter = filter.dataset.filter; $$('.filter-chip').forEach(chip => { const active = chip === filter; chip.classList.toggle('selected', active); chip.setAttribute('aria-pressed', String(active)); }); renderTasks(); }
  const tab = event.target.closest('[data-list]');
  if (tab) { lifeFilter = tab.dataset.list; $$('.life-tab').forEach(button => { const active = button === tab; button.classList.toggle('selected', active); button.setAttribute('aria-pressed', String(active)); }); renderLife(); }
  const delTask = event.target.closest('[data-delete-task]');
  if (delTask && confirm('Delete this task? This cannot be undone.')) { data.tasks = data.tasks.filter(task => task.id !== Number(delTask.dataset.deleteTask)); save(); renderTasks(); }
  const delGoal = event.target.closest('[data-remove-goal]');
  if (delGoal && confirm('Delete this goal? This cannot be undone.')) { data.goals = data.goals.filter(goal => goal.id !== Number(delGoal.dataset.removeGoal)); save(); renderGoals(); }
  const delVision = event.target.closest('[data-delete-vision]');
  if (delVision && confirm('Delete this vision board item? This cannot be undone.')) { data.vision = data.vision.filter(item => item.id !== Number(delVision.dataset.deleteVision)); save(); renderVision(); }
  const delLife = event.target.closest('[data-delete-life]');
  if (delLife && confirm('Delete this list item? This cannot be undone.')) { data.life = data.life.filter(item => item.id !== Number(delLife.dataset.deleteLife)); save(); renderLife(); }
  const editNote = event.target.closest('[data-edit-note]');
  if (editNote) { const note = notes.find(item => item.id === Number(editNote.dataset.editNote)); if (note) { editingNoteId = note.id; $('#note-title').value = note.title; $('#note-body').value = note.body; $('#note-tags').value = (note.tags || []).join(', '); $('#note-editing-label').textContent = 'Editing an existing note'; $('#save-note').textContent = 'Update note'; $('#cancel-note').hidden = false; $('#note-title').focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }
  const delNote = event.target.closest('[data-delete-note]');
  if (delNote && confirm('Delete this note? This cannot be undone.')) { notes = notes.filter(note => note.id !== Number(delNote.dataset.deleteNote)); saveNotes(); renderNotes(); }
  const delTransaction = event.target.closest('[data-delete-transaction]');
  if (delTransaction && confirm('Delete this transaction? This cannot be undone.')) { data.finance.transactions = data.finance.transactions.filter(item => item.id !== Number(delTransaction.dataset.deleteTransaction)); save(); renderFinance(); }
  const delSavings = event.target.closest('[data-delete-savings]');
  if (delSavings && confirm('Delete this savings goal? This cannot be undone.')) { data.finance.savings = data.finance.savings.filter(item => item.id !== Number(delSavings.dataset.deleteSavings)); save(); renderFinance(); }
  const delCategoryBudget = event.target.closest('[data-delete-category-budget]');
  if (delCategoryBudget && confirm('Delete this category limit? This cannot be undone.')) { delete data.finance.categoryBudgets[delCategoryBudget.dataset.deleteCategoryBudget]; save(); renderFinance(); }
  const delBill = event.target.closest('[data-delete-bill]');
  if (delBill && confirm('Delete this recurring bill? This cannot be undone.')) { data.finance.bills = data.finance.bills.filter(item => item.id !== Number(delBill.dataset.deleteBill)); save(); renderFinance(); }
  const contribute = event.target.closest('[data-contribute]');
  if (contribute) { const goal = data.finance.savings.find(item => item.id === Number(contribute.dataset.contribute)); const amount = Number(prompt(`How much are you adding to ${goal?.name || 'this goal'}?`)); if (goal && amount > 0) { goal.saved = Number(goal.saved) + amount; save(); renderFinance(); } }
  const delEvent = event.target.closest('[data-delete-event]');
  if (delEvent && confirm('Delete this calendar item? This cannot be undone.')) { data.calendar = data.calendar.filter(item => item.id !== Number(delEvent.dataset.deleteEvent)); save(); renderCalendar(); }
  if (event.target.closest('#export-notes')) exportNotes();
  if (event.target.closest('#backup-export')) downloadBackup();
  if (event.target.closest('#cancel-note')) resetNoteForm();
  if (event.target.closest('#quick-add') || event.target.closest('#task-plus')) { navigate('tasks'); $('#task-input').focus(); }
  if (event.target.closest('#goal-add')) addGoal();
  if (event.target.closest('#vision-add')) addVision();
  if (event.target.closest('#list-add')) addLife();
  const toastButton = event.target.closest('[data-toast]'); if (toastButton) toast(toastButton.dataset.toast);
  if (event.target.closest('#shuffle-note')) $('#daily-note').textContent = reminders[Math.floor(Math.random() * reminders.length)];
  if (event.target.closest('#save-focus')) { data.focus = $('#focus-input').value.trim(); save(); toast(data.focus ? 'Your focus is saved.' : 'Focus cleared. Take the day as it comes.'); }
  if (event.target.closest('#theme-toggle')) { const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem(THEME_KEY, theme); setTheme(theme); }
});
function resetNoteForm() { editingNoteId = null; $('#note-form').reset(); $('#note-editing-label').textContent = 'Saved privately in this browser'; $('#save-note').textContent = 'Save note'; $('#cancel-note').hidden = true; }
$('#note-form').addEventListener('submit', event => {
  event.preventDefault();
  const title = $('#note-title').value.trim(), body = $('#note-body').value.trim(), tags = [...new Set($('#note-tags').value.split(',').map(tag => tag.trim()).filter(Boolean))]; if (!title || !body) return;
  const current = editingNoteId ? notes.find(note => note.id === editingNoteId) : null;
  if (current) { current.title = title; current.body = body; current.tags = tags; current.updatedAt = new Date().toISOString(); }
  else notes.unshift({ id: Date.now(), title, body, tags, updatedAt: new Date().toISOString() });
  saveNotes(); resetNoteForm(); renderNotes(); toast(current ? 'Note updated.' : 'Note saved.');
});
$('#notes-search').addEventListener('input', renderNotes);
$('#note-tag-filter').addEventListener('change', renderNotes);
$('#finance-month').addEventListener('change', renderFinance);
$('#finance-currency').addEventListener('change', () => { data.finance.currency = $('#finance-currency').value; save(); renderFinance(); });
$('#transaction-form').addEventListener('submit', event => {
  event.preventDefault(); const amount = Number($('#transaction-amount').value); if (!(amount > 0)) return;
  data.finance.transactions.push({ id: Date.now(), name: $('#transaction-name').value.trim(), amount, type: $('#transaction-type').value, category: $('#transaction-category').value.trim(), date: $('#transaction-date').value });
  save(); event.currentTarget.reset(); $('#transaction-date').value = localDate(); renderFinance(); toast('Transaction saved.');
});
$('#budget-form').addEventListener('submit', event => {
  event.preventDefault(); const month = $('#finance-month').value, amount = Number($('#budget-amount').value);
  if (amount > 0) data.finance.budgets[month] = amount; else delete data.finance.budgets[month];
  save(); renderFinance(); toast('Monthly limit saved.');
});
$('#category-budget-save').addEventListener('click', () => {
  const month = $('#finance-month').value, category = $('#category-budget-name').value.trim(), amount = Number($('#category-budget-amount').value);
  if (!category || !(amount > 0)) { toast('Add a category and a limit greater than zero.'); return; }
  data.finance.categoryBudgets[`${month}|${category}`] = amount; save(); $('#category-budget-name').value = ''; $('#category-budget-amount').value = ''; renderFinance();
});
$('#bill-form').addEventListener('submit', event => {
  event.preventDefault(); data.finance.bills.push({ id: Date.now(), name: $('#bill-name').value.trim(), amount: Number($('#bill-amount').value), day: Number($('#bill-day').value) || null });
  save(); event.currentTarget.reset(); renderFinance(); toast('Recurring bill added.');
});
$('#savings-add').addEventListener('click', () => {
  const name = prompt('What are you saving for?'); if (!name?.trim()) return;
  const target = Number(prompt('What is your savings target?')); if (!(target > 0)) { toast('Enter a target greater than zero.'); return; }
  data.finance.savings.push({ id: Date.now(), name: name.trim(), target, saved: 0 }); save(); renderFinance();
});
$('#event-form').addEventListener('submit', event => {
  event.preventDefault(); data.calendar.push({ id: Date.now(), name: $('#event-name').value.trim(), date: $('#event-date').value, time: $('#event-time').value, repeat: $('#event-repeat').value });
  save(); event.currentTarget.reset(); $('#event-date').value = localDate(); renderCalendar(); toast('Added to your plans.');
});
$('#review-form').addEventListener('submit', event => {
  event.preventDefault(); const key = weekInfo().key;
  data.reviews[key] = { wins: $('#review-wins').value.trim(), learned: $('#review-learned').value.trim(), next: $('#review-next').value.trim(), updatedAt: new Date().toISOString() };
  save(); renderReview(); toast('Weekly review saved.');
});
function downloadBackup() {
  const payload = { app: 'Daymark', version: 1, exportedAt: new Date().toISOString(), data, notes, theme: localStorage.getItem(THEME_KEY) || 'dark' };
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })); link.download = `daymark-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href); toast('Backup downloaded. Keep it somewhere private.');
}
$('#backup-file').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    if (backup.app !== 'Daymark' || backup.version !== 1 || !backup.data || !Array.isArray(backup.notes) || ['tasks', 'goals', 'vision', 'life', 'calendar'].some(key => !Array.isArray(backup.data[key])) || !backup.data.reviews || typeof backup.data.reviews !== 'object' || !backup.data.finance || typeof backup.data.finance !== 'object') throw new Error('This is not a supported Daymark backup.');
    if (!confirm('Restore this backup? It will replace the Daymark data currently saved in this browser.')) return;
    localStorage.setItem(KEY, JSON.stringify({ ...structuredClone(seed), ...backup.data, finance: { ...seed.finance, ...(backup.data.finance || {}) } }));
    localStorage.setItem(NOTES_KEY, JSON.stringify(backup.notes)); localStorage.setItem(THEME_KEY, backup.theme === 'dark' ? 'dark' : 'light');
    location.reload();
  } catch (error) { toast(error.message || 'Could not read that backup file.'); }
  finally { event.target.value = ''; }
});
document.addEventListener('change', event => {
  if (event.target.matches('[data-task]')) { const task = data.tasks.find(item => item.id === Number(event.target.dataset.task)); if (task) task.done = event.target.checked; save(); renderTasks(); }
  if (event.target.matches('[data-goal]')) { const goal = data.goals.find(item => item.id === Number(event.target.dataset.goal)); if (goal) goal.done = event.target.checked; save(); renderGoals(); }
  if (event.target.matches('[data-life]')) { const item = data.life.find(row => row.id === Number(event.target.dataset.life)); if (item) item.done = event.target.checked; save(); renderLife(); }
  if (event.target.matches('[data-bill-paid]')) { const key = `${$('#finance-month').value}:${event.target.dataset.billPaid}`; data.finance.paidBills ||= {}; if (event.target.checked) data.finance.paidBills[key] = true; else delete data.finance.paidBills[key]; save(); renderFinance(); }
});
$('#task-form').addEventListener('submit', event => {
  event.preventDefault(); const input = $('#task-input'); if (!input.value.trim()) return;
  addTask(input.value, $('#task-category').value); input.value = ''; toast('Task added. You’ve got this.');
});
window.addEventListener('hashchange', () => navigate(location.hash.slice(1) || 'home'));
if (location.hash) navigate(location.hash.slice(1));
