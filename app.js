const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const KEY = 'daymark-space-v1';
const GMAIL_METADATA_SCOPE = 'https://www.googleapis.com/auth/gmail.metadata';
const GOOGLE_IDENTITY_SCRIPT = 'https://accounts.google.com/gsi/client';
function isValidGoogleOAuthClientId(value) { return typeof value === 'string' && /^\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(value); }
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
  errands: [],
  reviews: {},
  dailyReviews: {},
  inventory: [],
  hobbies: [],
  hobbyProjectTemplates: [],
  recipes: [],
  mealPlan: [],
  homeRoutines: [],
  homeMaintenance: [],
  homeMaintenanceTemplates: [],
  homeAssets: [],
  documents: [],
  collections: [],
  settings: { notificationsEnabled: false, dashboardHidden: [], dashboardOrder: ['tasks','goals','email','focus','reminder'], gmailClientId: '' }
};
let data, dataRecoveryRaw = null, dataRecoveryMode = false;
const failedStorageKeys = new Set();
try {
  const storedRaw = localStorage.getItem(KEY);
  const stored = JSON.parse(storedRaw || '{}');
  const isStoredRecord = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
  if (!isStoredRecord(stored)) throw new Error('Saved dashboard data is not an object.');
  for (const [field, initial] of Object.entries(seed)) {
    if (Array.isArray(initial) && stored[field] !== undefined && (!Array.isArray(stored[field]) || stored[field].some(item => !isStoredRecord(item)))) throw new Error(`Saved ${field} data is damaged.`);
  }
  if (stored.inventory?.some(item => item.density !== undefined && item.density !== null && (!Number.isFinite(Number(item.density)) || Number(item.density) < 0.01 || Number(item.density) > 20))) throw new Error('Saved ingredient density data is damaged.');
  if (stored.finance !== undefined && !isStoredRecord(stored.finance)) throw new Error('Saved Finance data is damaged.');
  for (const field of ['transactions', 'bills', 'savings']) if (stored.finance?.[field] !== undefined && (!Array.isArray(stored.finance[field]) || stored.finance[field].some(item => !isStoredRecord(item)))) throw new Error(`Saved Finance ${field} data is damaged.`);
  for (const field of ['budgets', 'categoryBudgets', 'paidBills']) if (stored.finance?.[field] !== undefined && !isStoredRecord(stored.finance[field])) throw new Error(`Saved Finance ${field} data is damaged.`);
  if (stored.finance?.currency !== undefined && !['INR', 'USD', 'EUR', 'GBP'].includes(stored.finance.currency)) throw new Error('Saved Finance currency is unsupported.');
  for (const field of ['reviews', 'dailyReviews']) if (stored[field] !== undefined && !isStoredRecord(stored[field])) throw new Error(`Saved ${field} data is damaged.`);
  if (stored.settings !== undefined && !isStoredRecord(stored.settings)) throw new Error('Saved settings data is damaged.');
  if (stored.settings?.dashboardHidden !== undefined && (!Array.isArray(stored.settings.dashboardHidden) || stored.settings.dashboardHidden.some(key => !['tasks', 'goals', 'email', 'focus', 'reminder'].includes(key)))) throw new Error('Saved dashboard visibility settings are damaged.');
  if (stored.settings?.dashboardOrder !== undefined && (!Array.isArray(stored.settings.dashboardOrder) || stored.settings.dashboardOrder.some(key => !['tasks', 'goals', 'email', 'focus', 'reminder'].includes(key)))) throw new Error('Saved dashboard order is damaged.');
  if (stored.settings?.notifiedEvents !== undefined && !isStoredRecord(stored.settings.notifiedEvents)) throw new Error('Saved reminder history is damaged.');
  if (stored.settings?.notificationsEnabled !== undefined && typeof stored.settings.notificationsEnabled !== 'boolean') throw new Error('Saved reminder settings are damaged.');
  if (stored.settings?.gmailClientId !== undefined && stored.settings.gmailClientId !== '' && !isValidGoogleOAuthClientId(stored.settings.gmailClientId)) throw new Error('Saved Gmail OAuth client ID is damaged.');
  data = { ...structuredClone(seed), ...stored, finance: { ...seed.finance, ...(stored.finance || {}) }, settings: { ...seed.settings, ...(stored.settings || {}) } };
  for (const field of ['tasks', 'goals', 'vision', 'life', 'calendar', 'errands', 'inventory', 'hobbies', 'hobbyProjectTemplates', 'recipes', 'mealPlan', 'homeRoutines', 'homeMaintenance', 'homeMaintenanceTemplates', 'homeAssets', 'documents', 'collections']) if (!Array.isArray(data[field])) data[field] = [];
  for (const job of data.homeMaintenance) if (job && typeof job === 'object') {
    if (!['weekly', 'biweekly', 'monthly', 'quarterly', 'halfyearly', 'yearly', 'custom'].includes(job.cadence)) job.cadence = '';
    if (!Number.isInteger(Number(job.intervalCount)) || Number(job.intervalCount) < 1 || Number(job.intervalCount) > 365) job.intervalCount = 1;
    if (!['days', 'weeks', 'months'].includes(job.intervalUnit)) job.intervalUnit = 'months';
  }
  for (const hobby of data.hobbies) if (hobby && typeof hobby === 'object' && !Array.isArray(hobby.projects)) hobby.projects = [];
  if (!data.reviews || typeof data.reviews !== 'object' || Array.isArray(data.reviews)) data.reviews = {};
  if (!data.dailyReviews || typeof data.dailyReviews !== 'object' || Array.isArray(data.dailyReviews)) data.dailyReviews = {};
  if (!Array.isArray(data.settings.dashboardHidden)) data.settings.dashboardHidden = [];
  const dashboardKeys = ['tasks','goals','email','focus','reminder'];
  const savedDashboardOrder = Array.isArray(data.settings.dashboardOrder) ? data.settings.dashboardOrder : [];
  data.settings.dashboardOrder = [...new Set(savedDashboardOrder.filter(key => dashboardKeys.includes(key))), ...dashboardKeys.filter(key => !savedDashboardOrder.includes(key))];
  if (!data.settings.notifiedEvents || typeof data.settings.notifiedEvents !== 'object') data.settings.notifiedEvents = {};
  if (!Array.isArray(data.finance.transactions)) data.finance.transactions = [];
  if (!Array.isArray(data.finance.bills)) data.finance.bills = [];
  if (!Array.isArray(data.finance.savings)) data.finance.savings = [];
} catch {
  data = structuredClone(seed);
  try { dataRecoveryRaw = localStorage.getItem(KEY); dataRecoveryMode = dataRecoveryRaw !== null; } catch {}
}
const NOTES_KEY = 'daymark-notes-v1';
const THEME_KEY = 'daymark-theme-v2';
const PHOTO_MANIFEST_URL = new URL('photos/manifest.json', document.baseURI);
const HOME_ATTACHMENTS_DB = 'daymark-home-files-v1';
const HOME_ATTACHMENT_LIMIT = 10 * 1024 * 1024;
const HOME_ATTACHMENT_TOTAL_LIMIT = 50 * 1024 * 1024;
const HOME_ATTACHMENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
let homeAttachmentsDbPromise = null;
function homeAttachmentsDB() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('This browser does not support local file storage.'));
  if (!homeAttachmentsDbPromise) homeAttachmentsDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(HOME_ATTACHMENTS_DB, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('files')) {
        const store = db.createObjectStore('files', { keyPath: 'id' });
        store.createIndex('assetId', 'assetId', { unique: false });
      }
    };
    request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result); };
    request.onerror = () => reject(request.error || new Error('Could not open local file storage.'));
    request.onblocked = () => reject(new Error('Close another Daymark tab to update local file storage.'));
  }).catch(error => { homeAttachmentsDbPromise = null; throw error; });
  return homeAttachmentsDbPromise;
}
function homeAttachmentRequest(mode, action, value) {
  return homeAttachmentsDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction('files', mode), store = tx.objectStore('files'), request = action(store, value);
    let result;
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => reject(request.error || new Error('Local file operation failed.'));
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error || new Error('Local file operation was cancelled.'));
  }));
}
function formatAttachmentSize(bytes) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`; }
async function deleteHomeAssetAttachments(assetId) {
  if (!('indexedDB' in window)) return;
  const files = await homeAttachmentRequest('readonly', store => store.getAll());
  await Promise.all(files.filter(file => String(file.assetId) === String(assetId)).map(file => homeAttachmentRequest('readwrite', store => store.delete(file.id))));
}
let notes = [], notesRecoveryRaw = null, notesRecoveryMode = false;
try {
  const raw = localStorage.getItem(NOTES_KEY), savedNotes = JSON.parse(raw || '[]');
  if (!Array.isArray(savedNotes) || savedNotes.some(note => !note || typeof note !== 'object' || Array.isArray(note) || !['string', 'number'].includes(typeof note.id) || typeof note.title !== 'string' || typeof note.body !== 'string' || (note.tags !== undefined && (!Array.isArray(note.tags) || note.tags.some(tag => typeof tag !== 'string'))))) throw new Error('Saved notes are damaged.');
  notes = savedNotes;
} catch { notes = []; try { notesRecoveryRaw = localStorage.getItem(NOTES_KEY); notesRecoveryMode = notesRecoveryRaw !== null; } catch {} }
let editingNoteId = null;
let editingRecipeId = null;
let editingInventoryId = null;
let isEditingInventory = false;
let pendingFinanceImport = [];
let pendingInventoryImport = [];
let pendingReceiptImport = [];
let pendingBillImport = [];
let editingTaskId = null;
let isEditingTask = false;
let editingEventId = null;
let isEditingEvent = false;
let editingErrandId = null;
let isEditingErrand = false;
let editingMaintenanceId = null;
let isEditingMaintenance = false;
let editingHomeAssetId = null;
let isEditingHomeAsset = false;
let editingDocumentId = null;
let isEditingDocument = false;
let editingTransactionId = null;
let isEditingTransaction = false;
let editingBillId = null;
let isEditingBill = false;
let editingHomeRoutineId = null;
let isEditingHomeRoutine = false;
let editingCollectionId = null;
let isEditingCollection = false;
let editingHobbyId = null;
let isEditingHobby = false;
let editingHobbyTemplateId = null;
let isEditingHobbyTemplate = false;
let editingHobbyProjectId = null;
let editingHobbyProjectHobbyId = null;
let isEditingHobbyProject = false;
let editingMealPlanId = null;
let isEditingMealPlan = false;
let editingSeasonalTemplateId = null;
let isEditingSeasonalTemplate = false;
let selectedReviewDate = localDate();
let selectedReviewWeekStart = weekInfo().key;
let followsCurrentReviewWeek = true;
let taskFilter = 'all';
let lifeFilter = 'Movies';
let personalPhotos = [];
let photoIntervalMs = 60000;
let photoIndex = -1;
let photoRotationTimer = null;
let photoRepoDirectory = null;
let pendingPhotoPaths = [];
let googleIdentityPromise = null;
let gmailAccessToken = '';
let gmailTokenExpiresAt = 0;
let gmailTokenClient = null;
let gmailAuthTimeout = null;
let gmailAuthAttemptId = 0;
let gmailDataRequestId = 0;
let gmailMessages = [];
const uploadedPhotoURLs = new Map();
const reminders = ['You are allowed to take things one day at a time.', 'Rest is part of the plan.', 'You can begin again at any moment.', 'Small steps count. You count.'];

function save() {
  if (dataRecoveryMode || notesRecoveryMode) { $('#data-recovery-status').textContent = 'Saving is paused until you download the unreadable data or restore from a known good backup.'; return false; }
  try { localStorage.setItem(KEY, JSON.stringify(data)); failedStorageKeys.delete(KEY); updateStorageWarning(); return true; }
  catch {
    failedStorageKeys.add(KEY); updateStorageWarning();
    toast('Your latest change is only in this tab. Download a backup before reloading, or free browser storage and try again.');
    return false;
  }
}
function updateStorageWarning() {
  const warning = $('#storage-write-warning'); if (!warning) return;
  const areas = [failedStorageKeys.has(KEY) ? 'dashboard' : '', failedStorageKeys.has(NOTES_KEY) ? 'notes' : '', failedStorageKeys.has(THEME_KEY) ? 'theme' : ''].filter(Boolean);
  warning.hidden = areas.length === 0;
  if (areas.length) $('#storage-write-warning-message').textContent = `Changes to your ${areas.join(' and ')} could not be saved. They are still only in this tab. Download a backup before reloading, or free browser storage and try again.`;
}
function saveThemePreference(theme) {
  try { localStorage.setItem(THEME_KEY, theme); failedStorageKeys.delete(THEME_KEY); updateStorageWarning(); return true; }
  catch { failedStorageKeys.add(THEME_KEY); updateStorageWarning(); toast('Your theme change is only in this tab. Download a backup before reloading, or free browser storage and try again.'); return false; }
}
function localDate(value = new Date()) { const year = value.getFullYear(), month = String(value.getMonth() + 1).padStart(2, '0'), day = String(value.getDate()).padStart(2, '0'); return `${year}-${month}-${day}`; }
function localDateOrdinal(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return NaN;
  const [year, month, day] = value.split('-').map(Number), date = new Date(year, month - 1, day, 12);
  if (localDate(date) !== value) return NaN;
  return Date.UTC(year, month - 1, day) / 86400000;
}
function calendarDayDelta(from, to) {
  const fromDay = localDateOrdinal(from), toDay = localDateOrdinal(to);
  return Number.isFinite(fromDay) && Number.isFinite(toDay) ? toDay - fromDay : NaN;
}
function inventoryExpiryLabel(value, today = localDate()) {
  const days = calendarDayDelta(today, value);
  if (!Number.isFinite(days)) return 'Expiry date needs review';
  if (days < 0) return `Expired ${Math.abs(days)} day${days === -1 ? '' : 's'} ago`;
  if (days === 0) return 'Use today';
  if (days === 1) return 'Use tomorrow';
  if (days <= 7) return `Use within ${days} days`;
  if (days <= 14) return `Best before in ${days} days`;
  return `Best before ${shortDate(value)}`;
}
let migratedInventoryIds = false;
const inventoryIds = new Set();
for (const [index, item] of data.inventory.entries()) if (item && typeof item === 'object') {
  if (item.id === undefined || item.id === null || inventoryIds.has(String(item.id))) { item.id = `inventory-${Date.now()}-${index}`; migratedInventoryIds = true; }
  inventoryIds.add(String(item.id));
}
let migratedGoalCompletions = false;
for (const goal of data.goals) if (goal.done && !goal.completedAt) { goal.completedAt = localDate(); migratedGoalCompletions = true; }
if (migratedGoalCompletions || migratedInventoryIds) save();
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
  renderDailySummary();
}
function taskDueLabel(value, today = localDate(), completed = false) {
  if (!value) return '';
  const days = calendarDayDelta(today, value);
  if (!Number.isFinite(days)) return 'Due date needs review';
  if (completed) return `Due ${shortDate(value)}`;
  if (days < 0) return `Overdue · ${shortDate(value)}`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due ${shortDate(value)}`;
}
function taskMarkup(task, deletable) {
  const dueLabel = taskDueLabel(task.dueDate, localDate(), task.done);
  return `<div class="task-row ${task.done ? 'completed' : ''}"><input class="task-check" type="checkbox" data-task="${escapeHtml(task.id)}" ${task.done ? 'checked' : ''} aria-label="Mark ${escapeHtml(task.text)} complete"><span class="task-name">${escapeHtml(task.text)}</span>${dueLabel ? `<span class="task-due ${!task.done && calendarDayDelta(localDate(), task.dueDate) < 0 ? 'is-overdue' : ''}">${escapeHtml(dueLabel)}</span>` : ''}<span class="task-tag">${escapeHtml(task.category)}</span>${deletable ? `<button class="note-action" type="button" data-edit-task="${escapeHtml(task.id)}" aria-label="Edit task: ${escapeHtml(task.text)}">Edit</button><button class="delete-task" type="button" data-delete-task="${escapeHtml(task.id)}" aria-label="Delete task: ${escapeHtml(task.text)}">×</button>` : ''}</div>`;
}
const periods = ['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly'];
const icons = { Daily: '☀', Weekly: '◷', Monthly: '✿', Quarterly: '↗', Yearly: '✧' };
function goalPeriodKey(period, value = localDate()) {
  const date = new Date(`${value}T12:00:00`);
  if (period === 'Daily') return localDate(date);
  if (period === 'Weekly') { date.setDate(date.getDate() - ((date.getDay() + 6) % 7)); return localDate(date); }
  if (period === 'Monthly') return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2,'0')}`;
  if (period === 'Quarterly') return `${date.getFullYear()}-Q${Math.floor(date.getMonth()/3)+1}`;
  return String(date.getFullYear());
}
function goalIsDone(goal) { return Boolean(goal.done && (!goal.completedAt || goalPeriodKey(goal.period, goal.completedAt) === goalPeriodKey(goal.period))); }
function renderGoals() {
  const goalItems = period => data.goals.filter(goal => goal.period === period);
  const goalHtml = period => {
    const items = goalItems(period), done = items.filter(goalIsDone).length;
    const percent = items.length ? Math.round(done / items.length * 100) : 0;
    return `<article class="panel period-card"><div class="period-title"><span class="period-icon" aria-hidden="true">${icons[period]}</span><div><h3>${period}</h3><p>${period === 'Daily' ? 'A little intention for today' : `Keep moving at your own pace`}</p></div></div>${items.length ? `<div class="progress-track" role="progressbar" aria-label="${period} goals completed" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><div class="progress-fill" style="width:${percent}%"></div></div>${items.map(goal => { const doneNow = goalIsDone(goal); return `<div class="period-goal"><input class="task-check" type="checkbox" data-goal="${escapeHtml(goal.id)}" ${doneNow ? 'checked' : ''} aria-label="Complete ${escapeHtml(goal.text)}"><span class="goal-text ${doneNow ? 'completed' : ''}">${escapeHtml(goal.text)}</span><button class="note-action" type="button" data-edit-goal="${escapeHtml(goal.id)}" aria-label="Edit goal: ${escapeHtml(goal.text)}">Edit</button><button class="goal-meter" type="button" data-remove-goal="${escapeHtml(goal.id)}" aria-label="Remove goal: ${escapeHtml(goal.text)}" title="Remove goal">×</button></div>`; }).join('')}` : `<div class="empty-state">No ${period.toLowerCase()} goals yet. Add one when you're ready.</div>`}</article>`;
  };
  $('#goal-periods').innerHTML = periods.map(goalHtml).join('');
  const preview = [...data.goals].slice(0, 3);
  $('#goal-preview').innerHTML = preview.length ? preview.map(g => {
    const items = goalItems(g.period), pct = Math.round(items.filter(goalIsDone).length / items.length * 100);
    return `<div class="goal-item"><div class="goal-line"><span>${escapeHtml(g.text)}</span><span>${pct}%</span></div><div class="progress-track" role="progressbar" aria-label="${escapeHtml(g.period)} goals completed" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><div class="progress-fill" style="width:${pct}%"></div></div></div>`;
  }).join('') : '<div class="empty-state">Add a goal to get started.</div>';
}
function renderVision() {
  $('#vision-grid').innerHTML = data.vision.length ? data.vision.map(item => { const image = safeImageURL(item.image); return `<article class="vision-card">${image ? `<img src="${escapeHtml(image)}" alt="" width="640" height="400" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '<span class="vision-spark" aria-hidden="true">✳</span>'}<button class="vision-delete" type="button" data-delete-vision="${escapeHtml(item.id)}" aria-label="Remove inspiration: ${escapeHtml(item.text)}">×</button><p>${escapeHtml(item.text)}</p><small>${escapeHtml(item.tag || 'A LITTLE INSPIRATION')}</small><button class="note-action" type="button" data-edit-vision="${escapeHtml(item.id)}" aria-label="Edit inspiration: ${escapeHtml(item.text)}">Edit</button></article>`; }).join('') : '<div class="life-empty">Your board is waiting for a little inspiration.</div>';
}
function renderLife() {
  const items = data.life.filter(item => item.kind === lifeFilter);
  $('#life-list').innerHTML = items.length ? items.map(item => `<div class="life-item ${item.done ? 'done' : ''}"><input class="task-check" type="checkbox" data-life="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''} aria-label="Mark ${escapeHtml(item.text)} complete"><span class="life-name">${escapeHtml(item.text)}</span><button class="note-action" type="button" data-edit-life="${escapeHtml(item.id)}" aria-label="Edit list item: ${escapeHtml(item.text)}">Edit</button><button class="delete-task" type="button" data-delete-life="${escapeHtml(item.id)}" aria-label="Remove from list: ${escapeHtml(item.text)}">×</button></div>`).join('') : '<div class="life-empty">Nothing on your list yet. Add a book, a film, or something new to try.</div>';
}
function renderNotes() {
  const query = ($('#notes-search')?.value || '').trim().toLowerCase();
  const selectedTag = $('#note-tag-filter')?.value || 'all';
  const tags = [...new Set(notes.flatMap(note => note.tags || []))].sort((a, b) => a.localeCompare(b));
  $('#note-tag-filter').innerHTML = `<option value="all">All tags</option>${tags.map(tag => `<option value="${escapeHtml(tag)}">${escapeHtml(tag)}</option>`).join('')}`;
  $('#note-tag-filter').value = tags.includes(selectedTag) ? selectedTag : 'all';
  const filtered = notes.filter(note => `${note.title} ${note.body} ${(note.tags || []).join(' ')}`.toLowerCase().includes(query) && (selectedTag === 'all' || (note.tags || []).includes(selectedTag)));
  $('#notes-count').textContent = `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`;
  $('#notes-list').innerHTML = filtered.length ? filtered.map(note => { const updated = new Date(note.updatedAt); const date = Number.isNaN(updated.getTime()) ? new Date() : updated; return `<article class="panel saved-note"><div class="saved-note-top"><time>${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)}</time><div><button class="note-action" data-edit-note="${escapeHtml(note.id)}">Edit</button><button class="note-action delete-note" data-delete-note="${escapeHtml(note.id)}">Delete</button></div></div><h3>${escapeHtml(note.title)}</h3><p>${escapeHtml(note.body).replace(/\n/g, '<br>')}</p>${(note.tags || []).length ? `<div class="note-tags">${note.tags.map(tag => `<span>${escapeHtml(tag)}</span>`).join('')}</div>` : ''}</article>`; }).join('') : `<div class="life-empty">${query || selectedTag !== 'all' ? 'No notes match those filters.' : 'Your notes will show up here. Start with a thought you want to keep.'}</div>`;
}
function saveNotes() {
  if (dataRecoveryMode || notesRecoveryMode) { $('#data-recovery-status').textContent = 'Saving is paused until you download the unreadable data or restore from a known good backup.'; return false; }
  try { localStorage.setItem(NOTES_KEY, JSON.stringify(notes)); failedStorageKeys.delete(NOTES_KEY); updateStorageWarning(); return true; }
  catch {
    failedStorageKeys.add(NOTES_KEY); updateStorageWarning();
    toast('Your latest change is only in this tab. Download a backup before reloading, or free browser storage and try again.');
    return false;
  }
}
async function exportNotes() {
  const markdown = `# Daymark Notes\n\nExported ${new Date().toLocaleString()}\n\n${notes.length ? notes.map(note => `## ${note.title}\n\n_${new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(note.updatedAt))}_${(note.tags || []).length ? `\n\nTags: ${(note.tags || []).join(', ')}` : ''}\n\n${note.body}`).join('\n\n---\n\n') : '_No notes yet._'}\n`;
  try {
    if (window.showSaveFilePicker) {
      const handle = await window.showSaveFilePicker({ suggestedName: 'daymark-notes.md', types: [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }] });
      const writable = await handle.createWritable(); await writable.write(markdown); await writable.close();
    } else {
      const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' })); link.download = 'daymark-notes.md'; link.click(); window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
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
  $('#transactions-list').innerHTML = transactions.length ? [...transactions].reverse().map(item => `<div class="transaction-row"><div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.category || 'Uncategorized')} · ${escapeHtml(item.date || '')}</small></div><span class="transaction-amount ${item.type === 'income' ? 'income' : 'expense'}">${item.type === 'income' ? '+' : '−'}${money(item.amount)}</span><button class="note-action" type="button" data-edit-transaction="${escapeHtml(item.id)}" aria-label="Edit transaction: ${escapeHtml(item.name)}">Edit</button><button class="delete-task" type="button" data-delete-transaction="${escapeHtml(item.id)}" aria-label="Delete transaction: ${escapeHtml(item.name)}">×</button></div>`).join('') : '<div class="empty-state">No transactions for this month yet.</div>';
  $('#savings-list').innerHTML = data.finance.savings.length ? data.finance.savings.map(goal => { const pct = Math.min(100, Math.round(Number(goal.saved) / Number(goal.target) * 100)); return `<div class="savings-item"><div class="savings-line"><strong>${escapeHtml(goal.name)}</strong><span>${money(goal.saved)} / ${money(goal.target)}</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><div class="savings-actions"><span>${pct}% saved</span><button class="note-action" type="button" data-contribute="${escapeHtml(goal.id)}">＋ Add savings</button><button class="note-action" type="button" data-edit-savings="${escapeHtml(goal.id)}">Edit</button><button class="note-action delete-note" type="button" data-delete-savings="${escapeHtml(goal.id)}">Remove</button></div></div>`; }).join('') : '<div class="empty-state">Add a savings goal to track progress.</div>';
  $('#bills-list').innerHTML = (data.finance.bills || []).length ? data.finance.bills.map(bill => { const paymentKey = `${month}:${String(bill.id)}`, paid = Boolean(data.finance.paidBills?.[paymentKey] || data.finance.paidBills?.[`${month}:${escapeHtml(bill.id)}`]), recorded = data.finance.transactions.some(transaction => String(transaction.recurringBillId) === String(bill.id) && transaction.billMonth === month); return `<div class="bill-row"><label><input type="checkbox" data-bill-paid="${escapeHtml(bill.id)}" ${paid ? 'checked' : ''}><span class="bill-name ${paid ? 'paid' : ''}">${escapeHtml(bill.name)}</span></label><span>${money(bill.amount)}${bill.day ? ` · day ${bill.day}` : ''}</span><button class="note-action" type="button" data-bill-record="${escapeHtml(bill.id)}" aria-label="${recorded ? 'Payment recorded for' : 'Record payment for'} ${escapeHtml(bill.name)}" ${recorded ? 'disabled' : ''}>${recorded ? 'Recorded' : 'Record payment'}</button><button class="note-action" type="button" data-edit-bill="${escapeHtml(bill.id)}" aria-label="Edit bill: ${escapeHtml(bill.name)}">Edit</button><button class="note-action delete-note" type="button" data-delete-bill="${escapeHtml(bill.id)}">Remove</button></div>`; }).join('') : '<div class="empty-state">Add recurring bills to track monthly payments.</div>';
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
  $('#upcoming-events').innerHTML = upcoming.length ? upcoming.map(event => `<div class="event-row"><div class="event-date"><strong>${new Intl.DateTimeFormat('en', { day: '2-digit' }).format(event.next)}</strong><span>${new Intl.DateTimeFormat('en', { month: 'short' }).format(event.next)}</span></div><div class="event-info"><strong>${escapeHtml(event.name)}</strong><small>${event.time ? escapeHtml(event.time) + ' · ' : ''}${event.repeat === 'none' ? 'One time' : `Repeats ${escapeHtml(event.repeat)}`}${event.place ? ` · ${escapeHtml(event.place)}` : ''}</small>${event.people ? `<small>With ${escapeHtml(event.people)}</small>` : ''}${event.prep ? `<small>${escapeHtml(event.prep)}</small>` : ''}</div><button class="note-action" type="button" data-edit-event="${escapeHtml(event.id)}" aria-label="Edit plan: ${escapeHtml(event.name)}">Edit</button><button class="delete-task" type="button" data-delete-event="${escapeHtml(event.id)}" aria-label="Delete plan: ${escapeHtml(event.name)}">×</button></div>`).join('') : '<div class="empty-state">Nothing scheduled in the next 30 days. Add a plan or routine.</div>';
  renderDailySummary();
}
function renderErrands() {
  const today = localDate();
  const pending = data.errands.filter(item => !item.done).sort((a,b) => (a.date || '9999').localeCompare(b.date || '9999'));
  const done = data.errands.filter(item => item.done);
  const dueNow = pending.filter(item => item.date && item.date <= today).length;
  $('#errand-summary').innerHTML = `<article class="panel"><strong>${pending.length}</strong><span>still to do · ${dueNow} due or overdue</span></article><article class="panel"><strong>${done.length}</strong><span>done and out of your head</span></article>`;
  $('#errands-list').innerHTML = data.errands.length ? [...pending,...done].map(item => `<article class="panel errand-row ${item.done ? 'completed' : ''}"><label><input type="checkbox" data-errand-done="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''}><span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.kind || 'Other')}${item.date ? ` · ${item.date < today && !item.done ? 'overdue · ' : ''}${escapeHtml(shortDate(item.date))}` : ' · no date'}${item.place ? ` · ${escapeHtml(item.place)}` : ''}</small>${item.note ? `<small>${escapeHtml(item.note)}</small>` : ''}</span></label><button class="note-action" type="button" data-errand-edit="${escapeHtml(item.id)}" aria-label="Edit errand: ${escapeHtml(item.name)}">Edit</button><button class="note-action delete-note" type="button" data-errand-delete="${escapeHtml(item.id)}">Remove</button></article>`).join('') : '<div class="empty-state">Add an errand or bring in the household restock list.</div>';
  renderDailySummary();
}
function renderDailyReview() {
  const today = localDate();
  if (selectedReviewDate > today) selectedReviewDate = today;
  const review = data.dailyReviews[selectedReviewDate] || {};
  $('#daily-review-day').max = today; $('#daily-review-day').value = selectedReviewDate;
  $('#daily-review-date').textContent = new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(new Date(`${selectedReviewDate}T12:00:00`));
  $('#daily-review-win').value = review.win || ''; $('#daily-review-tomorrow').value = review.tomorrow || '';
  $('#daily-review-saved').textContent = review.updatedAt ? `Saved ${new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(review.updatedAt))}` : `No reflection saved for ${selectedReviewDate === today ? 'today' : 'this date'} yet.`;
  $('#daily-review-save').textContent = selectedReviewDate === today ? "Save today's note" : 'Save reflection';
}
function saveDailyReview() {
  const win = $('#daily-review-win').value.trim(), tomorrow = $('#daily-review-tomorrow').value.trim();
  const current = data.dailyReviews[selectedReviewDate] || {};
  if (current.win === win && current.tomorrow === tomorrow) return false;
  data.dailyReviews[selectedReviewDate] = { win, tomorrow, updatedAt: new Date().toISOString() };
  save(); return true;
}
function addRestockErrands() {
  const low = data.inventory.filter(item => Number(item.quantity) <= Number(item.minimum));
  let added = 0;
  for (const item of low) {
    if (data.errands.some(errand => !errand.done && errand.sourceInventoryId === item.id)) continue;
    data.errands.push({ id: Date.now() + added, name: `Buy ${item.name} · ${Math.max(1, Number(item.minimum) - Number(item.quantity) + 1)} ${item.unit || 'item'}`, kind: 'Shopping', place: 'Groceries', note: `For ${item.room}`, date: '', done: false, sourceInventoryId: item.id }); added++;
  }
  if (added) { save(); renderErrands(); toast(`${added} low-stock ${added === 1 ? 'item was' : 'items were'} added to errands.`); }
  else toast(low.length ? 'Low-stock items are already in your errands.' : 'Nothing is below its restock level.');
}
$('#errand-form').addEventListener('submit', event => {
  event.preventDefault();
  const record = { name: $('#errand-name').value.trim(), kind: $('#errand-kind').value, date: $('#errand-date').value, place: $('#errand-place').value.trim(), note: $('#errand-note').value.trim() };
  if (isEditingErrand) {
    const current = data.errands.find(item => String(item.id) === String(editingErrandId));
    if (!current) { resetErrandForm(); toast('That errand is no longer in the list.'); return; }
    Object.assign(current, record); save(); resetErrandForm(); renderErrands(); toast('Errand updated.'); return;
  }
  data.errands.push({ id: Date.now(), ...record, done: false });
  save(); resetErrandForm(); renderErrands(); toast('Errand saved.');
});
function resetErrandForm() {
  editingErrandId = null; isEditingErrand = false; $('#errand-form').reset();
  $$('#errand-kind option[data-errand-edit-kind]').forEach(option => option.remove());
  $('#errand-save').textContent = '＋ Add errand'; $('#errand-cancel-edit').hidden = true; $('#errand-editing-status').textContent = '';
}
$('#errand-cancel-edit').addEventListener('click', resetErrandForm);
$('#restock-to-errands').addEventListener('click', addRestockErrands);
$('#restock-to-errands-home').addEventListener('click', addRestockErrands);
$('#daily-review-form').addEventListener('submit', event => {
  event.preventDefault();
  saveDailyReview(); renderDailyReview(); toast(selectedReviewDate === localDate() ? "Today's reflection is saved." : 'Reflection saved.');
});
$('#daily-review-day').addEventListener('change', event => {
  saveDailyReview(); const today = localDate(), requested = event.target.value;
  selectedReviewDate = requested && requested <= today ? requested : today; renderDailyReview();
});
function checkCalendarReminders() {
  if (!data.settings.notificationsEnabled || !('Notification' in window) || Notification.permission !== 'granted') return;
  const now = new Date(); data.settings.notifiedEvents ||= {};
  for (const event of data.calendar) {
    if (!event.reminder || !event.time) continue;
    const next = nextEvent(event); if (!next) continue;
    const scheduled = new Date(`${localDate(next)}T${event.time}:00`);
    const minutesUntil = (scheduled - now) / 60000;
    const key = `${escapeHtml(event.id)}:${localDate(next)}`;
    if (minutesUntil >= 0 && minutesUntil <= 10 && !data.settings.notifiedEvents[key]) {
      new Notification(`Coming up: ${event.name}`, { body: `Starts at ${event.time}.`, tag: key });
      data.settings.notifiedEvents[key] = true; save();
    }
  }
  const daysUntil = value => calendarDayDelta(localDate(now), value);
  const dueInventory = data.inventory.filter(item => item.expiry && daysUntil(item.expiry) <= 7);
  const dueDocuments = data.documents.filter(item => item.renewal && daysUntil(item.renewal) <= 14);
  const dueMaintenance = data.homeMaintenance.filter(item => !item.done && item.due && daysUntil(item.due) <= 7);
  const dueWarranties = [...data.homeMaintenance, ...data.homeAssets].filter(item => item.warrantyExpiry && daysUntil(item.warrantyExpiry) <= 14);
  const dueErrands = data.errands.filter(item => !item.done && item.date && daysUntil(item.date) <= 3);
  const dueTasks = data.tasks.filter(item => !item.done && item.dueDate && daysUntil(item.dueDate) <= 3);
  const dueHobbyTargets = data.hobbies.filter(item => item.target && daysUntil(item.target) <= 14);
  const dueHobbyProjects = data.hobbies.flatMap(item => (item.projects || []).map(project => ({ ...project, hobbyName: item.name }))).filter(project => project.target && daysUntil(project.target) <= 14 && !(project.checkpoints?.length && project.checkpoints.every(checkpoint => checkpoint.done)));
  const monthKey = localDate(now).slice(0,7), dayOfMonth = now.getDate();
  const dueBills = data.finance.bills.filter(bill => {
    const scheduledDay = Number(bill.day);
    if (!Number.isInteger(scheduledDay) || scheduledDay < 1) return false;
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const day = Math.min(scheduledDay, lastDay);
    const dueSoonOrOverdue = day <= dayOfMonth || day - dayOfMonth <= 3;
    return dueSoonOrOverdue && !data.finance.paidBills?.[`${monthKey}:${String(bill.id)}`] && !data.finance.paidBills?.[`${monthKey}:${escapeHtml(bill.id)}`];
  });
  const alertKey = `home-dates:${localDate(now)}`;
  if ((dueInventory.length || dueDocuments.length || dueMaintenance.length || dueWarranties.length || dueBills.length || dueErrands.length || dueTasks.length || dueHobbyTargets.length || dueHobbyProjects.length) && !data.settings.notifiedEvents[alertKey]) {
    new Notification('Daymark: dates to check', { body: `${dueTasks.length} task(s), ${dueErrands.length} errand(s), ${dueInventory.length} household item(s), ${dueDocuments.length} renewal(s), ${dueMaintenance.length} home job(s), ${dueWarranties.length} warranty expiry/expiries, ${dueBills.length} bill(s), ${dueHobbyTargets.length} hobby target(s), and ${dueHobbyProjects.length} project target(s) are due soon or overdue.`, tag: alertKey });
    data.settings.notifiedEvents[alertKey] = true; save();
  }
}
window.setInterval(checkCalendarReminders, 30000);
let periodRefreshDate = localDate();
window.setInterval(() => { const today = localDate(); if (today !== periodRefreshDate) { saveDailyReview(); saveWeeklyReview(); periodRefreshDate = today; if (followsCurrentReviewWeek) selectedReviewWeekStart = weekInfo().key; renderGoals(); renderDailySummary(); renderDailyReview(); renderReview(); renderErrands(); renderHomeManagement(); setMealPlanDateBounds(); renderMealPlan(); } }, 60000);
function weekInfo(date = new Date()) {
  const start = new Date(date); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start); end.setDate(end.getDate() + 6);
  const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  return { key, start, end };
}
function renderReview() {
  const currentWeek = weekInfo();
  if (selectedReviewWeekStart > currentWeek.key) selectedReviewWeekStart = currentWeek.key;
  const week = weekInfo(new Date(`${selectedReviewWeekStart}T12:00:00`)), review = data.reviews[week.key] || {};
  $('#review-week-day').max = localDate(); $('#review-week-day').value = week.key;
  $('#review-week-label').textContent = `${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(week.start)} – ${new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(week.end)} · Look back gently. Pick a direction for the week ahead.`;
  $('#review-wins').value = review.wins || ''; $('#review-learned').value = review.learned || ''; $('#review-next').value = review.next || '';
  $('#review-saved-label').textContent = review.updatedAt ? `Last saved ${new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(review.updatedAt))}` : `No review saved for the week of ${shortDate(week.key)} yet.`;
  $('#review-save').textContent = week.key === currentWeek.key ? 'Save this week’s review' : 'Save weekly review';
}
function saveWeeklyReview() {
  const record = { wins: $('#review-wins').value.trim(), learned: $('#review-learned').value.trim(), next: $('#review-next').value.trim() };
  const current = data.reviews[selectedReviewWeekStart] || {};
  if (current.wins === record.wins && current.learned === record.learned && current.next === record.next) return false;
  data.reviews[selectedReviewWeekStart] = { ...record, updatedAt: new Date().toISOString() }; save(); return true;
}
const shortDate = value => value ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${value}T12:00:00`)) : 'No date';
function routineIsDue(routine, now = new Date()) {
  if (!routine.lastDone) return true;
  const last = new Date(`${routine.lastDone}T12:00:00`), today = new Date(`${localDate(now)}T12:00:00`);
  if (Number.isNaN(last.getTime())) return true;
  const days = Math.floor((today - last) / 86400000);
  if (routine.frequency === 'weekly') return days >= 7;
  if (routine.frequency === 'monthly') return today.getFullYear() * 12 + today.getMonth() > last.getFullYear() * 12 + last.getMonth();
  return days >= 1;
}
function nextMaintenanceDate(value, cadence, today = localDate(), intervalCount = 1, intervalUnit = 'months') {
  const startingDate = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : null;
  const dayIntervals = { weekly: 7, biweekly: 14 };
  const monthIntervals = { monthly: 1, quarterly: 3, halfyearly: 6, yearly: 12 };
  let stepDays = dayIntervals[cadence], stepMonths = monthIntervals[cadence];
  if (cadence === 'custom') {
    const count = Number(intervalCount);
    if (!Number.isInteger(count) || count < 1 || count > 365) return '';
    if (intervalUnit === 'days') stepDays = count;
    else if (intervalUnit === 'weeks') stepDays = count * 7;
    else if (intervalUnit === 'months') stepMonths = count;
    else return '';
  }
  if (!startingDate || Number.isNaN(startingDate.getTime()) || localDate(startingDate) !== value || (!stepDays && !stepMonths)) return '';
  if (stepDays) {
    for (let attempt = 0; attempt < 50000; attempt++) { startingDate.setDate(startingDate.getDate() + stepDays); if (localDate(startingDate) > today) return localDate(startingDate); }
    return '';
  }
  const [year, month, day] = value.split('-').map(Number), originalDay = day, step = stepMonths;
  let date = new Date(year, month - 1, 1, 12);
  for (let attempt = 0; attempt < 1200; attempt++) {
    date.setMonth(date.getMonth() + step, 1);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    const candidate = new Date(date.getFullYear(), date.getMonth(), Math.min(originalDay, lastDay), 12);
    const candidateValue = localDate(candidate);
    if (candidateValue > today) return candidateValue;
    date = new Date(candidate.getFullYear(), candidate.getMonth(), 1, 12);
  }
  return '';
}
function renderHomeManagement() {
  const soon = new Date(); soon.setDate(soon.getDate() + 14);
  const low = data.inventory.filter(item => Number(item.quantity) <= Number(item.minimum));
  const expiryDays = item => item.expiry ? calendarDayDelta(localDate(), item.expiry) : NaN;
  const expiredCount = data.inventory.filter(item => expiryDays(item) < 0).length;
  const dueWithin14Days = data.inventory.filter(item => expiryDays(item) >= 0 && expiryDays(item) <= 14).length;
  const maintenanceDue = data.homeMaintenance.filter(item => !item.done && item.due && item.due <= localDate(soon)).length;
  const warrantiesDue = [...data.homeMaintenance, ...data.homeAssets].filter(item => item.warrantyExpiry && item.warrantyExpiry <= localDate(soon)).length;
  $('#home-alerts').innerHTML = `<article class="panel"><strong>${low.length}</strong><span>items at or below restock level</span></article><article class="panel"><strong>${expiredCount + dueWithin14Days}</strong><span>${expiredCount} expired · ${dueWithin14Days} due within 14 days</span></article><article class="panel"><strong>${data.homeRoutines.filter(item => routineIsDue(item)).length}</strong><span>home routines due today</span></article><article class="panel"><strong>${maintenanceDue}</strong><span>open repairs due within 14 days</span></article><article class="panel"><strong>${warrantiesDue}</strong><span>warranties expired or ending within 14 days</span></article>`;
  $('#maintenance-asset').innerHTML = `<option value="">No linked asset</option>${data.homeAssets.map(asset => `<option value="${escapeHtml(asset.id)}">${escapeHtml(asset.name)}</option>`).join('')}`;
  const selectedRoom = $('#inventory-room-filter').value || 'all';
  const rooms = [...new Set(data.inventory.map(item => item.room))].sort();
  $('#inventory-room-filter').innerHTML = `<option value="all">All areas</option>${rooms.map(value => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('')}`;
  $('#inventory-room-filter').value = rooms.includes(selectedRoom) ? selectedRoom : 'all';
  $('#inventory-count').textContent = `${data.inventory.length} ${data.inventory.length === 1 ? 'item' : 'items'}`;
  const room = $('#inventory-room-filter').value;
  const items = data.inventory.filter(item => room === 'all' || item.room === room).sort((a,b) => (a.expiry || '9999').localeCompare(b.expiry || '9999'));
  $('#inventory-list').innerHTML = items.length ? items.map(item => { const storedQuantity = Number(item.quantity), quantity = Number.isFinite(storedQuantity) ? Math.max(0, storedQuantity) : 0, useAmount = Math.min(1, quantity), minimumUse = quantity > 0 ? Math.min(0.0000001, quantity) : 0, inputId = `inventory-use-${item.id}`; return `<div class="inventory-row"><div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.room)} · ${quantity} ${escapeHtml(item.unit || '')} on hand · restock below ${Number(item.minimum)}${Number(item.density) > 0 ? ` · density ${Number(item.density)} g/ml` : ''}${item.expiry ? ` · ${escapeHtml(inventoryExpiryLabel(item.expiry))}` : ''}</small></div><div class="inline-form inventory-use-controls"><label for="${escapeHtml(inputId)}">Use amount <span class="optional-label">${escapeHtml(item.unit || 'item')}</span><input id="${escapeHtml(inputId)}" data-inventory-use-amount type="number" min="${minimumUse}" max="${quantity}" step="any" value="${useAmount}" inputmode="decimal" aria-label="Amount of ${escapeHtml(item.name)} to use" ${quantity <= 0 ? 'disabled' : ''}></label><button class="note-action" type="button" data-inventory-use="${escapeHtml(item.id)}" ${quantity <= 0 ? 'disabled' : ''}>Use amount</button></div><button class="note-action" type="button" data-inventory-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" type="button" data-inventory-delete="${escapeHtml(item.id)}">Remove</button></div>`; }).join('') : '<div class="empty-state">No items in this area yet.</div>';
  $('#home-routines-list').innerHTML = data.homeRoutines.length ? data.homeRoutines.map(item => { const due = routineIsDue(item); return `<div class="inventory-row"><label><input type="checkbox" data-routine-done="${escapeHtml(item.id)}" ${!due ? 'checked' : ''}><strong class="${!due ? 'completed' : ''}">${escapeHtml(item.name)}</strong></label><small>${escapeHtml(item.frequency)} · last done ${item.lastDone ? shortDate(item.lastDone) : 'not yet'}</small><button class="note-action" type="button" data-routine-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" type="button" data-routine-delete="${escapeHtml(item.id)}">Remove</button></div>`; }).join('') : '<div class="empty-state">Add a small recurring job when it would help.</div>';
  const lines = data.inventory.filter(item => Number(item.quantity) <= Number(item.minimum)).map(item => [item.name,item.minimum - item.quantity + 1,item.unit || 'item',item.room,item.minimum,''].map(value => `"${String(value).replace(/"/g,'""')}"`).join(','));
  $('#grocery-list-output').textContent = lines.length ? lines.join('\n') : 'Nothing is below its restock level.';
  $('#maintenance-list').innerHTML = data.homeMaintenance.length ? [...data.homeMaintenance].sort((a,b) => (a.due || '9999').localeCompare(b.due || '9999')).map(item => { const cadenceLabel = item.cadence === 'custom' ? `every ${Number(item.intervalCount) || 1} ${item.intervalUnit || 'months'}` : item.cadence, asset = data.homeAssets.find(row => Number(row.id) === Number(item.assetId)); return `<div class="inventory-row"><label><input type="checkbox" data-maintenance-done="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''}><strong class="${item.done ? 'completed' : ''}">${escapeHtml(item.name)}</strong></label><small>${escapeHtml(item.area || 'Home')}${asset ? ` · ${escapeHtml(asset.name)}` : ''}${item.season ? ` · ${escapeHtml(item.season)}` : ''} · ${item.due ? `due ${shortDate(item.due)}` : 'no due date'}${cadenceLabel ? ` · repeats ${escapeHtml(cadenceLabel)}` : ''}${item.lastCompletedAt ? ` · last done ${shortDate(item.lastCompletedAt)}` : ''}${item.warrantyExpiry ? ` · warranty ends ${shortDate(item.warrantyExpiry)}` : ''}${item.cost ? ` · paid ${money(item.cost)}` : ''}${item.note ? ` · ${escapeHtml(item.note)}` : ''}</small><details class="service-note-disclosure"><summary>Visit note (optional)</summary><label class="service-note-label" for="maintenance-service-note-${escapeHtml(item.id)}">What was done during this service visit?</label><textarea id="maintenance-service-note-${escapeHtml(item.id)}" data-maintenance-service-note maxlength="500" rows="2" placeholder="Parts used, work completed, or follow-up"></textarea></details><button class="note-action" type="button" data-maintenance-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" type="button" data-maintenance-delete="${escapeHtml(item.id)}">Remove</button></div>`; }).join('') : '<div class="empty-state">Log a repair, service, or seasonal job to keep it from slipping by.</div>';
  $('#home-assets-list').innerHTML = data.homeAssets.length ? [...data.homeAssets].sort((a,b) => (a.warrantyExpiry || '9999').localeCompare(b.warrantyExpiry || '9999')).map(item => `<article class="inventory-row"><div><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.area || 'Home')}${item.makeModel ? ` · ${escapeHtml(item.makeModel)}` : ''}${item.purchaseDate ? ` · bought ${shortDate(item.purchaseDate)}` : ''}${item.warrantyExpiry ? ` · warranty ends ${shortDate(item.warrantyExpiry)}` : ' · no warranty date'}${item.serial ? ` · serial ${escapeHtml(item.serial)}` : ''}${item.note ? ` · ${escapeHtml(item.note)}` : ''}</small>${item.supportUrl ? `<a href="${escapeHtml(item.supportUrl)}" target="_blank" rel="noopener noreferrer">Support or warranty details</a>` : ''}${homeAssetServiceHistory(item)}<div class="home-attachment-tools"><label class="home-attachment-picker">Add a warranty or service file<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" aria-label="Add a warranty or service file for ${escapeHtml(item.name)}" data-home-attachment-upload="${escapeHtml(item.id)}"></label><small>Private to this browser · PDF/JPG/PNG/WebP · 10 MB per file</small><div data-home-attachments="${escapeHtml(item.id)}" class="home-attachments-list" aria-live="polite"><span>Loading local files…</span></div></div></div><button class="note-action" type="button" data-home-asset-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" type="button" data-home-asset-delete="${escapeHtml(item.id)}">Remove</button></article>`).join('') : '<div class="empty-state">Keep appliance details and warranty dates here when useful.</div>';
  renderHomeAttachments();
  renderSeasonalTemplates();
  renderDailySummary();
}
async function renderHomeAttachments() {
  const lists = $$('[data-home-attachments]'), orphanList = $('#home-orphan-files');
  if (!lists.length && !orphanList) return;
  try {
    const all = await homeAttachmentRequest('readonly', store => store.getAll());
    for (const list of lists) {
      if (!list.isConnected) continue;
      const rows = all.filter(file => String(file.assetId) === list.dataset.homeAttachments).sort((a, b) => b.addedAt - a.addedAt);
      list.innerHTML = rows.length ? rows.map(file => `<div class="home-attachment-row"><span>${escapeHtml(file.name)} <small>${formatAttachmentSize(file.size)} · ${shortDate(file.addedAtDate)}</small></span><button class="note-action" type="button" data-home-attachment-download="${escapeHtml(file.id)}">Download</button><button class="note-action delete-note" type="button" data-home-attachment-delete="${escapeHtml(file.id)}">Remove</button></div>`).join('') : '<span>No local files attached.</span>';
    }
    if (orphanList?.isConnected) {
      const orphans = all.filter(file => !data.homeAssets.some(asset => String(asset.id) === String(file.assetId)));
      orphanList.innerHTML = orphans.length ? `<h3>Unlinked local files</h3><p>A home asset was removed before these files could be cleaned up. Download or remove them here.</p>${orphans.map(file => `<div class="home-attachment-row"><span>${escapeHtml(file.name)} <small>${formatAttachmentSize(file.size)} · unlinked</small></span><button class="note-action" type="button" data-home-attachment-download="${escapeHtml(file.id)}">Download</button><button class="note-action delete-note" type="button" data-home-attachment-delete="${escapeHtml(file.id)}">Remove</button></div>`).join('')}` : '';
    }
  } catch (error) {
    lists.filter(list => list.isConnected).forEach(list => { list.textContent = `Local file storage is unavailable: ${error.message}`; });
    if (orphanList?.isConnected) orphanList.textContent = `Local file storage is unavailable: ${error.message}`;
  }
}
function homeAssetServiceHistory(asset) {
  const jobs = data.homeMaintenance.filter(job => Number(job.assetId) === Number(asset.id));
  if (!jobs.length) return '';
  const entries = jobs.flatMap(job => {
    const history = Array.isArray(job.completionHistory) ? job.completionHistory.filter(row => row && /^\d{4}-\d{2}-\d{2}$/.test(row.date || '')) : [];
    const fallback = !history.length && (job.lastCompletedAt || job.doneAt) ? [{ date: job.lastCompletedAt || job.doneAt }] : [];
    return [...history, ...fallback].map(row => ({ ...row, jobName: job.name, note: row.note ?? job.note ?? '' }));
  }).sort((a,b) => b.date.localeCompare(a.date));
  return `<details class="asset-service-history"><summary>Service history · ${entries.length} ${entries.length === 1 ? 'visit' : 'visits'} · ${jobs.length} ${jobs.length === 1 ? 'job' : 'jobs'}</summary>${entries.length ? `<ul>${entries.map(entry => `<li>${shortDate(entry.date)} · ${escapeHtml(entry.jobName)}${entry.note ? ` — ${escapeHtml(entry.note)}` : ''}</li>`).join('')}</ul>` : '<p>No service visits recorded yet.</p>'}</details>`;
}
function seasonalTemplateDate(template, from = new Date()) {
  const month = Number(template.month), preferredDay = Number(template.day) || 1;
  if (!Number.isInteger(month) || month < 1 || month > 12) return '';
  let year = from.getFullYear(), date;
  for (let attempt = 0; attempt < 2; attempt++, year++) {
    const lastDay = new Date(year, month, 0).getDate();
    date = new Date(year, month - 1, Math.min(preferredDay, lastDay), 12);
    if (localDate(date) >= localDate(from)) return localDate(date);
  }
  return '';
}
function renderSeasonalTemplates() {
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  $('#seasonal-template-list').innerHTML = data.homeMaintenanceTemplates.length ? data.homeMaintenanceTemplates.map(template => {
    const scheduled = data.homeMaintenance.find(job => job.templateId === template.id && !job.done);
    const nextDate = scheduled?.due || seasonalTemplateDate(template);
    return `<div class="inventory-row"><div><strong>${escapeHtml(template.name)}</strong><small>${escapeHtml(template.area || 'Home')} · ${escapeHtml(template.period || 'Seasonal')} · every ${escapeHtml(months[Number(template.month) - 1] || 'unknown month')} ${Number(template.day) || 1}</small>${scheduled ? `<small>Next check is already scheduled for ${shortDate(nextDate)}.</small>` : ''}</div><button class="note-action" type="button" data-seasonal-edit="${escapeHtml(template.id)}">Edit</button><button class="note-action" type="button" data-seasonal-schedule="${escapeHtml(template.id)}" ${scheduled ? 'disabled' : ''}>${scheduled ? 'Scheduled' : 'Schedule next'}</button><button class="note-action delete-note" type="button" data-seasonal-delete="${escapeHtml(template.id)}">Remove template</button></div>`;
  }).join('') : '<p class="empty-state">Save your own seasonal jobs and choose the month that fits your home.</p>';
}
function hobbyProjectMarkup(hobby, project) {
  const checkpoints = project.checkpoints || [], done = checkpoints.filter(item => item.done).length, progress = checkpoints.length ? Math.round(done / checkpoints.length * 100) : 0;
  return `<section class="hobby-project"><div class="hobby-project-heading"><div><h3>${escapeHtml(project.name)}</h3><small>${project.target ? `Target ${shortDate(project.target)}` : 'No target date'} · ${checkpoints.length} checkpoints</small></div><div><button class="note-action" type="button" data-project-edit="${escapeHtml(project.id)}" data-project-hobby="${escapeHtml(hobby.id)}">Edit</button><button class="note-action delete-note" type="button" data-project-delete="${escapeHtml(project.id)}" data-project-hobby="${escapeHtml(hobby.id)}">Remove</button></div></div>${project.notes ? `<p>${escapeHtml(project.notes)}</p>` : ''}<div class="progress-track" role="progressbar" aria-label="${escapeHtml(project.name)} checkpoint progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><div class="progress-fill" style="width:${progress}%"></div></div>${checkpoints.map(checkpoint => `<label class="hobby-milestone"><input type="checkbox" data-project-checkpoint-done="${escapeHtml(hobby.id)}:${escapeHtml(project.id)}:${escapeHtml(checkpoint.id)}" ${checkpoint.done ? 'checked' : ''}>${escapeHtml(checkpoint.name)}</label>`).join('')}<form class="inline-form project-checkpoint-form" data-project-checkpoint-form="${escapeHtml(project.id)}" data-project-hobby="${escapeHtml(hobby.id)}"><label class="visually-hidden" for="project-checkpoint-${escapeHtml(hobby.id)}-${escapeHtml(project.id)}">Add a checkpoint</label><input id="project-checkpoint-${escapeHtml(hobby.id)}-${escapeHtml(project.id)}" name="checkpoint" maxlength="120" required placeholder="Add a checkpoint"><button class="note-action" type="submit">Add step</button></form></section>`;
}
function renderHobbies() {
  const options = data.hobbies.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join('') || '<option value="">Add a hobby first</option>';
  $('#hobby-session-select').innerHTML = options; $('#hobby-milestone-hobby').innerHTML = options; $('#hobby-project-hobby').innerHTML = options;
  $('#hobby-plan-hobby').innerHTML = options;
  $('#hobby-plan-template').innerHTML = data.hobbyProjectTemplates.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join('') || '<option value="">Create a reusable plan first</option>';
  $('#hobby-plan-apply').disabled = !data.hobbies.length || !data.hobbyProjectTemplates.length;
  $('#hobby-template-list').innerHTML = data.hobbyProjectTemplates.length ? data.hobbyProjectTemplates.map(item => `<article class="hobby-project"><div class="hobby-project-heading"><div><h3>${escapeHtml(item.name)}</h3><small>${(item.checkpoints || []).length} checkpoints · reusable across hobbies</small></div><div><button class="note-action" type="button" data-hobby-template-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" type="button" data-hobby-template-delete="${escapeHtml(item.id)}">Remove plan</button></div></div><ul>${(item.checkpoints || []).map(step => `<li>${escapeHtml(step)}</li>`).join('')}</ul></article>`).join('') : '<p class="empty-state">Save a small learning arc once, then reuse it for any hobby.</p>';
  $('#hobbies-list').innerHTML = data.hobbies.length ? data.hobbies.map(item => {
    item.projects ||= [];
    const minutes = (item.sessions || []).reduce((sum, session) => sum + Number(session.minutes || 0), 0);
    const resources = (item.resources || []).map(safeImageURL).filter(Boolean);
    const sessions = (item.sessions || []).slice().reverse().map(session => `<div class="hobby-session-row"><span>${shortDate(session.date)} · ${Number(session.minutes)} min${session.note ? ` — ${escapeHtml(session.note)}` : ''}</span><div><button class="note-action" type="button" data-hobby-session-edit="${escapeHtml(item.id)}:${escapeHtml(session.id)}" aria-label="Edit practice session from ${escapeHtml(shortDate(session.date))}">Edit</button><button class="note-action delete-note" type="button" data-hobby-session-delete="${escapeHtml(item.id)}:${escapeHtml(session.id)}" aria-label="Remove practice session from ${escapeHtml(shortDate(session.date))}">Remove</button></div></div>`).join('');
    return `<article class="panel hobby-card"><div class="panel-heading"><div><h2>${escapeHtml(item.name)}</h2><p>${escapeHtml(item.focus || 'A practice path at your own pace')}</p></div><button class="note-action" type="button" data-hobby-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" type="button" data-hobby-delete="${escapeHtml(item.id)}">Remove</button></div><p>${escapeHtml(item.notes || '')}</p>${resources.length ? `<details><summary>Learning links (${resources.length})</summary><ul>${resources.map(url => `<li><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a></li>`).join('')}</ul></details>` : ''}<div class="hobby-stats"><span>${(item.sessions || []).length} sessions</span><span>${minutes} minutes logged</span><span>${(item.milestones || []).filter(m => m.done).length}/${(item.milestones || []).length} milestones</span></div>${(item.milestones || []).map(m => `<div class="hobby-milestone"><label><input type="checkbox" data-milestone="${escapeHtml(item.id)}:${escapeHtml(m.id)}" ${m.done ? 'checked' : ''}>${escapeHtml(m.title)}</label><button class="note-action" type="button" data-milestone-edit="${escapeHtml(item.id)}:${escapeHtml(m.id)}" aria-label="Edit milestone: ${escapeHtml(m.title)}">Edit</button><button class="note-action delete-note" type="button" data-milestone-delete="${escapeHtml(item.id)}:${escapeHtml(m.id)}" aria-label="Remove milestone: ${escapeHtml(m.title)}">Remove</button></div>`).join('')}<details><summary>Practice notes</summary>${sessions || '<p>No sessions yet.</p>'}</details>${item.projects.length ? `<div class="hobby-project-list"><h3>Projects</h3>${item.projects.map(project => hobbyProjectMarkup(item,project)).join('')}</div>` : ''}</article>`;
  }).join('') : '<div class="empty-state">Your next long-running interest can start here.</div>';
}
function renderCookbook() {
  const filter = $('#recipe-filter').value;
  const recipes = data.recipes.filter(item => filter === 'all' || item.status === filter);
  const stock = data.inventory.filter(item => /pantry|kitchen/i.test(item.room));
  $('#recipe-stock-note').textContent = stock.length ? `${stock.length} pantry and kitchen items can be checked against recipes.` : 'Add pantry items to compare ingredients.';
  $('#meal-plan-recipe').innerHTML = data.recipes.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.name)}</option>`).join('') || '<option value="">Add a recipe first</option>';
  $('#recipe-list').innerHTML = recipes.length ? recipes.map(item => {
    const ingredients = item.ingredients || [];
    const source = safeImageURL(item.source);
    return `<article class="panel recipe-card"><div class="panel-heading"><div><h2>${escapeHtml(item.name)}</h2><p>${item.status === 'made' ? 'Made' : 'Want to try'}${item.madeAt ? ` · ${shortDate(item.madeAt)}` : ''}${item.rating ? ` · ${Number(item.rating)} of 5` : ''}</p></div><div><button class="note-action" data-recipe-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" data-recipe-delete="${escapeHtml(item.id)}">Remove</button></div></div>${source ? `<p><a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">Open recipe source</a></p>` : ''}<h3>Ingredients</h3><ul>${ingredients.map(name => { const status = ingredientStockStatus(name, stock), alternative = status !== 'available' ? recipeSubstitute(item, name, stock) : ''; const note = status === 'available' ? ' · in stock' : alternative ? ` · use ${escapeHtml(alternative)} instead` : status === 'check' ? ' · check pantry quantity or unit' : ' · needs shopping'; return `<li>${escapeHtml(name)}${note}</li>`; }).join('')}</ul>${item.steps ? `<details><summary>Method</summary><p>${escapeHtml(item.steps).replace(/\n/g, '<br>')}</p></details>` : ''}${item.personalNotes ? `<details><summary>Your notes</summary><p>${escapeHtml(item.personalNotes).replace(/\n/g, '<br>')}</p></details>` : ''}${item.status !== 'made' ? `<button class="outline-button" data-recipe-made="${escapeHtml(item.id)}">Mark as made</button>` : ''}</article>`;
  }).join('') : '<div class="empty-state">Save a recipe you want to try, or one you want to remember.</div>';
  renderMealPlan();
}
function renderMealPlan() {
  const today = localDate(), end = new Date(); end.setDate(end.getDate() + 6);
  const weekPlans = data.mealPlan.filter(item => item.date >= today && item.date <= localDate(end)).sort((a,b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
  const pantry = data.inventory.filter(item => /pantry|kitchen/i.test(item.room));
  $('#meal-plan-list').innerHTML = weekPlans.length ? weekPlans.map(item => `<article class="meal-plan-row"><div><span class="eyebrow">${escapeHtml(item.kind)} · ${shortDate(item.date)}</span><strong>${escapeHtml(item.recipeName)}</strong>${item.note ? `<small>${escapeHtml(item.note)}</small>` : ''}</div><button class="note-action" type="button" data-meal-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" type="button" data-meal-delete="${escapeHtml(item.id)}">Remove</button></article>`).join('') : '<div class="empty-state">Plan a meal for the coming week when it helps.</div>';
  const entries = mealPlanIngredientNeeds(weekPlans, pantry);
  const missing = entries.filter(item => item.status === 'missing'), check = entries.filter(item => item.status === 'check');
  $('#meal-shopping-list').innerHTML = `${missing.length ? `<h3>Need to buy</h3><ul>${missing.map(item => `<li>${escapeHtml(item.name)}</li>`).join('')}</ul><button class="outline-button" id="meal-shopping-to-errands" type="button">Add missing items to errands</button>` : ''}${check.length ? `<h3>Check pantry quantities</h3><ul>${check.map(item => `<li>${escapeHtml(item.name)}</li>`).join('')}</ul>` : ''}${!missing.length && !check.length ? '<p class="empty-state">Your planned meals are covered by the pantry.</p>' : ''}`;
}
function addMealShoppingErrands() {
  const today = localDate(), end = new Date(); end.setDate(end.getDate() + 6);
  const plans = data.mealPlan.filter(item => item.date >= today && item.date <= localDate(end));
  const pantry = data.inventory.filter(item => /pantry|kitchen/i.test(item.room));
  const missing = mealPlanIngredientNeeds(plans, pantry).filter(item => item.status === 'missing').map(item => item.name);
  let added = 0;
  for (const ingredient of missing) {
    const name = `Buy ${ingredient}`;
    if (data.errands.some(item => !item.done && item.kind === 'Shopping' && item.name.toLowerCase() === name.toLowerCase())) continue;
    data.errands.push({ id: Date.now() + added, name, kind: 'Shopping', place: 'Groceries', note: 'For this week’s meal plan', date: '', done: false }); added++;
  }
  if (added) { save(); renderErrands(); toast(`${added} meal-plan ${added === 1 ? 'item added' : 'items added'} to errands.`); }
  else toast(missing.length ? 'Meal-plan items are already in errands.' : 'There are no missing ingredients to add.');
}
function normalizeIngredient(value) {
  const quantityPrefix = /^\s*(?:about|approx(?:\.|imate(?:ly)?)?|around|roughly|from|~)\s*/i;
  const leadingAmount = /^\s*(?:(?:\d+\s+)?\d+\s*\/\s*\d+|\d+(?:\.\d+)?)(?:\s*(?:[-–]|\bto\b)\s*(?:(?:\d+\s+)?\d+\s*\/\s*\d+|\d+(?:\.\d+)?))?\s*/i;
  return String(value).toLowerCase()
    .replace(quantityPrefix, '')
    .replace(leadingAmount, '')
    .replace(/\b(?:fl\s*oz|fluid\s+ounces?|cups?|tbsp|tablespoons?|tsp|teaspoons?|grams?|kilograms?|kg|g|millilit(?:er|re)s?|ml|lit(?:er|re)s?|ounces?|oz|pounds?|lbs?|pinch(?:es)?|cloves?|cans?|packets?|bunch(?:es)?|pieces?|fluid|fl|large|medium|small|fresh|chopped|diced|minced|sliced|peeled|crushed|ground|grated|optional|to taste)\b/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b(?:beans|onions|tomatoes|potatoes|apples|lemons|limes|carrots|peppers|eggs|chickpeas|scallions|mushrooms|zucchinis|courgettes|aubergines)\b/g, word => word.slice(0, -1));
}
function ingredientInStock(ingredient, stockNames) {
  return ingredientStockStatus(ingredient, stockNames) === 'available';
}
function ingredientStockStatus(ingredient, stockNames) {
  const wanted = normalizeIngredient(ingredient); if (!wanted) return 'missing';
  const aliases = { cilantro: ['coriander'], coriander: ['cilantro'], scallion: ['spring onion','green onion'], 'spring onion': ['scallion','green onion'], chickpea: ['garbanzo bean'], 'garbanzo bean': ['chickpea'], aubergine: ['eggplant'], eggplant: ['aubergine'], courgette: ['zucchini'], zucchini: ['courgette'] };
  const wantedNames = [wanted, ...(aliases[wanted] || []).map(normalizeIngredient)];
  const required = parseIngredientAmount(ingredient);
  let hasMatch = false, hasPositive = false, hasUncertain = false, totalBase = 0;
  for (const item of stockNames) {
    const available = normalizeIngredient(item.name || '');
    const itemAliases = aliases[available] || [];
    if (![...wantedNames, ...itemAliases.map(normalizeIngredient)].includes(available) && !wantedNames.some(name => itemAliases.map(normalizeIngredient).includes(name))) continue;
    hasMatch = true;
    const quantity = Number(item.quantity);
    if (!(quantity > 0)) continue;
    hasPositive = true;
    if (!required) return 'available';
    const availableUnit = unitAmount(item.unit);
    if (!required.unit || !availableUnit) { hasUncertain = true; continue; }
    const availableBase = quantity * availableUnit.factor;
    if (required.unit.group === availableUnit.group) totalBase += availableBase;
    else {
      const density = Number(item.density);
      if (!(density >= 0.01 && density <= 20) || !Number.isFinite(density)) { hasUncertain = true; continue; }
      if (availableUnit.group === 'volume' && required.unit.group === 'mass') totalBase += availableBase * density;
      else if (availableUnit.group === 'mass' && required.unit.group === 'volume') totalBase += availableBase / density;
      else hasUncertain = true;
    }
  }
  if (!hasMatch || !hasPositive) return 'missing';
  if (!required) return 'available';
  if (totalBase >= required.amount * required.unit.factor) return 'available';
  return hasUncertain ? 'check' : 'missing';
}
function recipeSubstitute(recipe, ingredient, stock) {
  const key = normalizeIngredient(ingredient);
  const row = (recipe.substitutions || []).find(item => normalizeIngredient(item.ingredient) === key && ingredientInStock(item.substitute, stock));
  return row?.substitute || '';
}
function mealIngredientStatus(plan, ingredient, stock) {
  const directStatus = ingredientStockStatus(ingredient, stock);
  if (directStatus === 'available') return directStatus;
  const recipe = data.recipes.find(item => item.id === plan.recipeId);
  if (recipeSubstitute({ substitutions: plan.substitutions || recipe?.substitutions || [] }, ingredient, stock)) return 'available';
  return directStatus;
}
function mealPlanIngredientNeeds(plans, stock) {
  const byName = new Map();
  for (const plan of plans) for (const name of plan.ingredients || []) {
    const key = normalizeIngredient(name); if (!key) continue;
    const status = mealIngredientStatus(plan, name, stock), current = byName.get(key);
    const priority = { available: 0, check: 1, missing: 2 };
    if (!current || priority[status] > priority[current.status]) byName.set(key, { name, status });
  }
  return [...byName.values()];
}
function parseIngredientAmount(value) {
  value = String(value).trim().replace(/^(?:about|approx(?:\.|imate(?:ly)?)?|around|roughly|from)\s+|^~/i, '').replace(/\bto\b/gi, '-');
  const fraction = '[\\u00bc\\u00bd\\u00be\\u2153\\u2154\\u215b\\u215c\\u215d\\u215e]';
  const number = `(?:\\d+\\s+\\d+\\s*\\/\\s*\\d+|\\d+\\s*\\/\\s*\\d+|\\d+\\s*${fraction}|\\d+(?:\\.\\d+)?|${fraction})`;
  const match = String(value).trim().match(new RegExp(`^(${number})(?:\\s*[-\u2013]\\s*(${number}))?\\s*(fl\\s*\\.?\\s*oz\\.?|fluid\\s+ounces?|[a-zA-Z]+)?`, 'i'));
  if (!match) return null;
  const amountText = (match[2] || match[1]).trim();
  const fractions = { '\u00bc': .25, '\u00bd': .5, '\u00be': .75, '\u2153': 1/3, '\u2154': 2/3, '\u215b': .125, '\u215c': .375, '\u215d': .625, '\u215e': .875 };
  const unicodeFraction = amountText.match(new RegExp(`^(\\d+)\\s*(${fraction})$`));
  const fractionOnly = amountText.match(new RegExp(`^(${fraction})$`));
  const parts = amountText.split(/\\s+/);
  const amount = unicodeFraction ? Number(unicodeFraction[1]) + fractions[unicodeFraction[2]] : fractionOnly ? fractions[fractionOnly[1]] : parts.length === 2 ? Number(parts[0]) + Number(parts[1].split('/')[0]) / Number(parts[1].split('/')[1]) : amountText.includes('/') ? Number(amountText.split('/')[0]) / Number(amountText.split('/')[1]) : Number(amountText);
  const unit = match[3] ? unitAmount(match[3]) : null;
  return Number.isFinite(amount) && amount > 0 ? { amount, unit } : null;
}
function unitAmount(value) {
  const unit = String(value || '').toLowerCase().trim().replace(/\./g, '').replace(/\s+/g, ' ');
  const table = {
    mcg: ['mass', .000001], ug: ['mass', .000001], microgram: ['mass', .000001], micrograms: ['mass', .000001], mg: ['mass', .001], milligram: ['mass', .001], milligrams: ['mass', .001], g: ['mass', 1], gram: ['mass', 1], grams: ['mass', 1], kg: ['mass', 1000], kilogram: ['mass', 1000], kilograms: ['mass', 1000], oz: ['mass', 28.3495], ounce: ['mass', 28.3495], ounces: ['mass', 28.3495], lb: ['mass', 453.592], lbs: ['mass', 453.592], pound: ['mass', 453.592], pounds: ['mass', 453.592],
    cc: ['volume', 1], ml: ['volume', 1], milliliter: ['volume', 1], milliliters: ['volume', 1], millilitre: ['volume', 1], millilitres: ['volume', 1], cl: ['volume', 10], centiliter: ['volume', 10], centiliters: ['volume', 10], centilitre: ['volume', 10], centilitres: ['volume', 10], dl: ['volume', 100], deciliter: ['volume', 100], deciliters: ['volume', 100], decilitre: ['volume', 100], decilitres: ['volume', 100], l: ['volume', 1000], liter: ['volume', 1000], liters: ['volume', 1000], litre: ['volume', 1000], litres: ['volume', 1000], tsp: ['volume', 4.92892], teaspoon: ['volume', 4.92892], teaspoons: ['volume', 4.92892], tbsp: ['volume', 14.7868], tablespoon: ['volume', 14.7868], tablespoons: ['volume', 14.7868], cup: ['volume', 236.588], cups: ['volume', 236.588], 'fl oz': ['volume', 29.5735], floz: ['volume', 29.5735], 'fluid ounce': ['volume', 29.5735], 'fluid ounces': ['volume', 29.5735], pint: ['volume', 473.176], pints: ['volume', 473.176], quart: ['volume', 946.353], quarts: ['volume', 946.353], gallon: ['volume', 3785.41], gallons: ['volume', 3785.41],
    egg: ['count', 1], eggs: ['count', 1], clove: ['count', 1], cloves: ['count', 1], piece: ['count', 1], pieces: ['count', 1], pc: ['count', 1], pcs: ['count', 1], item: ['count', 1], items: ['count', 1], each: ['count', 1], dozen: ['count', 12], dozens: ['count', 12],
    bag: ['package:bag', 1], bags: ['package:bag', 1], bottle: ['package:bottle', 1], bottles: ['package:bottle', 1], box: ['package:box', 1], boxes: ['package:box', 1], jar: ['package:jar', 1], jars: ['package:jar', 1], packet: ['package:packet', 1], packets: ['package:packet', 1], pack: ['package:pack', 1], packs: ['package:pack', 1], can: ['package:can', 1], cans: ['package:can', 1], bunch: ['package:bunch', 1], bunches: ['package:bunch', 1]
  };
  const unitEntry = table[unit];
  return unitEntry ? { group: unitEntry[0], factor: unitEntry[1] } : null;
}
function setMealPlanDateBounds() { const end = new Date(); end.setDate(end.getDate() + 6); $('#meal-plan-date').min = localDate(); $('#meal-plan-date').max = localDate(end); }
function renderDocuments() {
  const today = localDate();
  $('#documents-list').innerHTML = data.documents.length ? [...data.documents].sort((a,b) => a.renewal.localeCompare(b.renewal)).map(item => {
    const days = Math.ceil((new Date(`${item.renewal}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000);
    return `<article class="panel document-row"><div><span class="eyebrow">${escapeHtml(item.kind)}</span><h2>${escapeHtml(item.name)}</h2><p>${days < 0 ? `Expired ${Math.abs(days)} days ago` : days === 0 ? 'Due today' : `Due in ${days} days`} · ${shortDate(item.renewal)}</p>${item.note ? `<small>${escapeHtml(item.note)}</small>` : ''}</div><div><button class="note-action" type="button" data-document-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" type="button" data-document-delete="${escapeHtml(item.id)}">Remove</button></div></article>`;
  }).join('') : '<div class="empty-state">Add a renewal date to keep it on your radar.</div>';
}
function renderCollections() {
  const filter = $('#collection-filter').value;
  const items = data.collections.filter(item => filter === 'all' || item.category === filter);
  $('#collections-list').innerHTML = items.length ? items.map(item => `<article class="panel collection-card"><span class="eyebrow">${escapeHtml(item.category)}</span><h2>${escapeHtml(item.title)}</h2>${item.note ? `<p>${escapeHtml(item.note)}</p>` : ''}<div><button class="note-action" type="button" data-collection-edit="${escapeHtml(item.id)}">Edit</button><button class="note-action delete-note" type="button" data-collection-delete="${escapeHtml(item.id)}">Remove</button></div></article>`).join('') : '<div class="empty-state">No saved items in this collection yet.</div>';
}
const dashboardWidgets = { tasks: 'Tasks', goals: 'Goals', email: 'Inbox note', focus: 'Daily focus', reminder: 'Daily reminder' };
function renderSettings() {
  $('#dashboard-settings').innerHTML = data.settings.dashboardOrder.map((key,index) => `<div class="dashboard-setting-row"><label><input type="checkbox" data-dashboard-widget="${key}" ${!data.settings.dashboardHidden.includes(key) ? 'checked' : ''}>Show ${dashboardWidgets[key]} on overview</label><div><button class="note-action" type="button" data-dashboard-move="${key}" data-direction="up" ${index === 0 ? 'disabled' : ''} aria-label="Move ${dashboardWidgets[key]} earlier">↑</button><button class="note-action" type="button" data-dashboard-move="${key}" data-direction="down" ${index === data.settings.dashboardOrder.length - 1 ? 'disabled' : ''} aria-label="Move ${dashboardWidgets[key]} later">↓</button></div></div>`).join('');
  const gmailClientField = $('#email-client-id');
  if (gmailClientField && document.activeElement !== gmailClientField) gmailClientField.value = data.settings.gmailClientId || '';
  const gmailSettingsStatus = $('#email-settings-status');
  if (gmailSettingsStatus) gmailSettingsStatus.textContent = data.settings.gmailClientId ? 'Google OAuth client ID saved in this browser. The ID is public configuration; no client secret or access token is stored.' : 'No Google client ID is saved on this device.';
  $('#email-forget-client').disabled = !data.settings.gmailClientId;
  const cardSelectors = { tasks: '.tasks-panel', goals: '.goals-panel', email: '.mail-panel', focus: '.focus-panel', reminder: '.note-panel' };
  for (const [key, selector] of Object.entries(cardSelectors)) { const card = $(selector); if (card) { card.hidden = data.settings.dashboardHidden.includes(key); card.style.order = data.settings.dashboardOrder.indexOf(key); } }
  const notificationStatus = !('Notification' in window) ? 'This browser does not support notifications.' : Notification.permission === 'denied' ? 'Notifications are blocked in browser settings. Change that permission there to enable reminders.' : data.settings.notificationsEnabled && Notification.permission === 'granted' ? 'Browser reminders are enabled for tasks, timed plans, errands, bills, and upcoming or overdue home dates while Daymark is open.' : 'Browser notifications can remind you about tasks, timed plans, errands, bills, and upcoming or overdue home dates while Daymark is open. Background delivery depends on your browser and device.';
  $('#notification-status').textContent = notificationStatus;
  $('#notifications-disable').hidden = !data.settings.notificationsEnabled;
}
let gmailUnreadCount = null;
let gmailStatusMessage = 'Gmail is not connected. You choose when Daymark requests access.';
let gmailBusy = false;
function setGmailBusy(value) {
  gmailBusy = value;
  for (const button of [$('#email-connect'), $('#email-connect-settings')]) if (button) button.disabled = value;
}
function renderGmailInbox() {
  const connected = Boolean(gmailAccessToken);
  const count = $('#email-unread-count');
  count.textContent = connected && gmailUnreadCount !== null ? `${gmailUnreadCount} unread messages in your Gmail inbox` : 'Connect Gmail to see the unread count and recent message headers. Daymark never loads email automatically.';
  $('#email-status').textContent = gmailStatusMessage;
  $('#email-connect').textContent = connected ? 'Refresh inbox' : data.settings.gmailClientId ? 'Connect Gmail' : 'Set up Gmail';
  $('#email-connect-settings').textContent = connected ? 'Refresh inbox' : 'Connect Gmail';
  $('#email-disconnect').hidden = !connected;
  $('#email-connected-dot').hidden = !connected;
  $('#email-messages').innerHTML = gmailMessages.length ? `<ul class="email-message-list">${gmailMessages.map(message => {
    const timestamp = Date.parse(message.dateHeader || ''), messageDate = new Date(timestamp), date = Number.isFinite(timestamp) && !Number.isNaN(messageDate.getTime()) ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(messageDate) : '';
    const unread = (message.labelIds || []).includes('UNREAD');
    const messageURL = `https://mail.google.com/mail/u/0/#all/${encodeURIComponent(message.id)}`;
    return `<li class="email-message ${unread ? 'unread' : ''}"><a href="${messageURL}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"><strong>${escapeHtml(message.subject || '(no subject)')}</strong><span>${escapeHtml(message.from || 'Unknown sender')}${date ? ` · ${escapeHtml(date)}` : ''}</span></a></li>`;
  }).join('')}</ul>` : '';
  if (gmailBusy) setGmailBusy(true);
}
function setGmailStatus(message) {
  gmailStatusMessage = message;
  const status = $('#email-status');
  if (status) status.textContent = message;
}
function loadGoogleIdentityLibrary() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (googleIdentityPromise) return googleIdentityPromise;
  googleIdentityPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GOOGLE_IDENTITY_SCRIPT; script.async = true; script.defer = true; script.referrerPolicy = 'strict-origin-when-cross-origin';
    script.onload = () => window.google?.accounts?.oauth2 ? resolve() : reject(new Error('Google authorization did not initialize.'));
    script.onerror = () => reject(new Error('Could not load Google authorization. Check your connection and try again.'));
    document.head.append(script);
  }).finally(() => { googleIdentityPromise = null; });
  return googleIdentityPromise;
}
async function gmailApiGet(resource, params, token) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${resource}?${query}`, {
    method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
  });
  if (response.status === 401) throw new Error('Gmail access expired. Connect again to refresh your inbox.');
  if (response.status === 403) throw new Error('Gmail did not allow this request. Check that the Gmail API is enabled and the metadata scope is approved.');
  if (!response.ok) throw new Error(`Gmail could not load the inbox (HTTP ${response.status}).`);
  return response.json();
}
function gmailHeader(message, name) {
  return message.payload?.headers?.find(header => header.name?.toLowerCase() === name.toLowerCase())?.value || '';
}
async function loadGmailInbox(token) {
  const requestId = ++gmailDataRequestId;
  gmailStatusMessage = 'Loading Gmail headers…'; renderGmailInbox();
  try {
    const [inboxLabel, messageList] = await Promise.all([
      gmailApiGet('labels/INBOX', { fields: 'id,messagesUnread' }, token),
      gmailApiGet('messages', { labelIds: 'INBOX', maxResults: '5', fields: 'messages(id)' }, token)
    ]);
    const messages = await Promise.all((messageList.messages || []).map(async item => {
      const detail = await gmailApiGet(`messages/${encodeURIComponent(item.id)}`, {
        format: 'metadata', metadataHeaders: ['From', 'Subject', 'Date'], fields: 'id,labelIds,payload(headers)'
      }, token);
      return { id: detail.id, labelIds: detail.labelIds || [], from: gmailHeader(detail, 'From'), subject: gmailHeader(detail, 'Subject'), dateHeader: gmailHeader(detail, 'Date') };
    }));
    if (requestId !== gmailDataRequestId || token !== gmailAccessToken) return;
    gmailUnreadCount = Number.isFinite(Number(inboxLabel.messagesUnread)) ? Number(inboxLabel.messagesUnread) : 0;
    gmailMessages = messages;
    gmailStatusMessage = messages.length ? `Showing ${messages.length} recent inbox message${messages.length === 1 ? '' : 's'}; message bodies and attachments were not requested.` : 'Your Gmail inbox has no recent messages to show.';
  } catch (error) {
    if (requestId !== gmailDataRequestId || token !== gmailAccessToken) return;
    if (/access expired/i.test(error.message)) { gmailAccessToken = ''; gmailTokenExpiresAt = 0; gmailUnreadCount = null; gmailMessages = []; }
    gmailStatusMessage = error.message || 'Could not load Gmail metadata.';
  }
  renderGmailInbox();
}
async function handleGmailToken(response, attemptId) {
  if (attemptId !== gmailAuthAttemptId) return;
  clearTimeout(gmailAuthTimeout); gmailAuthTimeout = null;
  if (!response || response.error || !response.access_token) {
    gmailStatusMessage = response?.error ? 'Google authorization was not completed. Daymark did not connect.' : 'Google did not return an access token. Try connecting again.';
    setGmailBusy(false); renderGmailInbox(); return;
  }
  if (window.google?.accounts?.oauth2?.hasGrantedAllScopes && !window.google.accounts.oauth2.hasGrantedAllScopes(response, GMAIL_METADATA_SCOPE)) {
    gmailStatusMessage = 'Gmail metadata permission was not granted. Daymark remains disconnected.';
    setGmailBusy(false); renderGmailInbox(); return;
  }
  gmailAccessToken = response.access_token;
  gmailTokenExpiresAt = Date.now() + Math.max(1, Number(response.expires_in) || 3600) * 1000;
  await loadGmailInbox(gmailAccessToken);
  setGmailBusy(false); renderGmailInbox();
}
async function connectGmail() {
  const clientId = data.settings.gmailClientId || '';
  if (!clientId) {
    navigate('settings'); $('#email-client-id').focus();
    $('#email-settings-status').textContent = 'Save your Google OAuth web client ID before connecting Gmail.';
    return;
  }
  if (!isValidGoogleOAuthClientId(clientId)) { setGmailStatus('The saved Google OAuth client ID is not valid. Update it in Settings.'); navigate('settings'); return; }
  if (gmailAccessToken && Date.now() < gmailTokenExpiresAt - 30000) {
    setGmailBusy(true); setGmailStatus('Refreshing Gmail metadata…'); await loadGmailInbox(gmailAccessToken); setGmailBusy(false); renderGmailInbox(); return;
  }
  if (gmailAccessToken) { gmailAccessToken = ''; gmailTokenExpiresAt = 0; gmailUnreadCount = null; gmailMessages = []; renderGmailInbox(); }
  if (!window.google?.accounts?.oauth2) {
    setGmailBusy(true); setGmailStatus('Loading Google authorization…');
    try { await loadGoogleIdentityLibrary(); setGmailStatus('Google authorization is ready. Press Connect Gmail again to review access.'); }
    catch (error) { setGmailStatus(error.message || 'Could not load Google authorization.'); }
    finally { setGmailBusy(false); renderGmailInbox(); }
    return;
  }
  const attemptId = ++gmailAuthAttemptId;
  setGmailBusy(true); setGmailStatus('Waiting for Google account selection and permission…');
  try {
    gmailTokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: GMAIL_METADATA_SCOPE,
      include_granted_scopes: true,
      callback: response => handleGmailToken(response, attemptId)
    });
    gmailAuthTimeout = window.setTimeout(() => { if (gmailAuthAttemptId === attemptId && gmailBusy) { gmailAuthAttemptId++; setGmailStatus('Connection was canceled or timed out. You can try again when ready.'); setGmailBusy(false); } }, 90000);
    gmailTokenClient.requestAccessToken();
  } catch { clearTimeout(gmailAuthTimeout); gmailAuthTimeout = null; gmailAuthAttemptId++; setGmailBusy(false); setGmailStatus('Google could not start authorization. Check the configured website origin.'); }
}
function disconnectGmail() {
  const token = gmailAccessToken;
  gmailAuthAttemptId++; clearTimeout(gmailAuthTimeout); gmailAuthTimeout = null;
  gmailDataRequestId++;
  gmailAccessToken = ''; gmailTokenExpiresAt = 0; gmailUnreadCount = null; gmailMessages = [];
  setGmailBusy(false); setGmailStatus('Gmail disconnected. No token or email results are stored in Daymark.'); renderGmailInbox();
  if (token && window.google?.accounts?.oauth2?.revoke) {
    try { window.google.accounts.oauth2.revoke(token, () => {}); }
    catch { setGmailStatus('Gmail disconnected in Daymark. If Google consent remains, remove it from your Google Account connections.'); }
  }
  toast('Gmail disconnected.');
}
function renderDailySummary() {
  const today = localDate();
  const openTasks = data.tasks.filter(t => !t.done), tasks = openTasks.slice(0,4);
  const events = data.calendar.map(event => ({ ...event, next: nextEvent(event) })).filter(event => event.next && localDate(event.next) === today);
  const goals = data.goals.filter(g => g.period === 'Daily' && !goalIsDone(g));
  const routines = data.homeRoutines.filter(routineIsDue);
  const errands = data.errands.filter(item => !item.done && item.date && item.date <= today);
  const summary = [...events.map(e => `Plan: ${escapeHtml(e.name)}`), ...tasks.map(t => `Task: ${escapeHtml(t.text)}`), ...errands.map(e => `Errand: ${escapeHtml(e.name)}`), ...goals.map(g => `Daily intention: ${escapeHtml(g.text)}`), ...routines.map(r => `Home routine: ${escapeHtml(r.name)}`)];
  $('#daily-plan-summary').innerHTML = `<section class="panel"><h2>Today, gently</h2><p>${openTasks.length} open ${openTasks.length === 1 ? 'task' : 'tasks'} · ${events.length} ${events.length === 1 ? 'plan' : 'plans'} · ${errands.length} errands · ${goals.length} daily intentions · ${routines.length} home routines due</p>${summary.slice(0,10).map(line => `<p>${line}</p>`).join('') || '<p>A little open space in the day.</p>'}</section>`;
}
function renderSearch() {
  const query = ($('#global-search-input')?.value || '').trim().toLowerCase();
  if (!query) { $('#global-search-results').innerHTML = '<p class="empty-state">Search tasks, notes, reflections, home records, recipes, and more.</p>'; return; }
  const sources = [];
  const add = (kind, label, view, record) => {
    let details = '';
    try { details = JSON.stringify(record ?? ''); } catch { details = ''; }
    sources.push({ kind, label: String(label || kind), view, searchText: `${label || ''} ${details}`.toLowerCase() });
  };
  data.tasks.forEach(item => add('Task', item.text, 'tasks', item));
  notes.forEach(item => add('Note', item.title, 'notes', item));
  data.calendar.forEach(item => add('Plan', item.name, 'calendar', item));
  data.errands.forEach(item => add('Errand', item.name, 'errands', item));
  data.inventory.forEach(item => add('Home stock', item.name, 'home-management', item));
  data.homeMaintenance.forEach(item => add('Maintenance', item.name, 'home-management', item));
  data.homeMaintenanceTemplates.forEach(item => add('Maintenance plan', item.name, 'home-management', item));
  data.homeAssets.forEach(item => add('Home asset', item.name, 'home-management', item));
  data.homeRoutines.forEach(item => add('Home routine', item.name, 'home-management', item));
  data.hobbies.forEach(item => {
    add('Hobby', item.name, 'hobbies', item);
    (item.sessions || []).forEach(session => add('Practice session', `${item.name} · ${session.date || 'session'}`, 'hobbies', session));
    (item.milestones || []).forEach(milestone => add('Hobby milestone', milestone.title || milestone.name, 'hobbies', milestone));
    (item.projects || []).forEach(project => add('Hobby project', `${item.name} · ${project.name}`, 'hobbies', project));
  });
  data.hobbyProjectTemplates.forEach(item => add('Learning plan', item.name, 'hobbies', item));
  data.recipes.forEach(item => add('Recipe', item.name, 'cookbook', item));
  data.mealPlan.forEach(item => add('Meal plan', `${item.recipeName || 'Meal'} · ${item.date || ''}`, 'cookbook', item));
  data.documents.forEach(item => add('Renewal', item.name, 'documents', item));
  data.collections.forEach(item => add('Collection', item.title, 'collections', item));
  data.goals.forEach(item => add(`${item.period || ''} goal`.trim(), item.text, 'goals', item));
  data.life.forEach(item => add(item.kind || 'Life list', item.text, 'life', item));
  data.vision.forEach(item => add('Inspiration', item.text, 'inspiration', item));
  data.finance.transactions.forEach(item => add('Finance transaction', item.name, 'finance', item));
  data.finance.bills.forEach(item => add('Recurring bill', item.name, 'finance', item));
  data.finance.savings.forEach(item => add('Savings goal', item.name, 'finance', item));
  add('Monthly budget', 'Monthly spending limit', 'finance', data.finance.budgets);
  Object.entries(data.finance.categoryBudgets || {}).forEach(([key, amount]) => add('Category budget', key, 'finance', { key, amount }));
  Object.entries(data.dailyReviews).forEach(([date, item]) => add('Daily reflection', date, 'review', item));
  Object.entries(data.reviews).forEach(([date, item]) => add('Weekly review', date, 'review', item));
  personalPhotos.forEach(path => add('Photo', path, 'inspiration', path));
  const hits = sources.filter(item => item.searchText.includes(query)).slice(0, 40);
  $('#global-search-results').innerHTML = hits.length ? hits.map(item => `<button class="global-search-result" type="button" data-search-view="${item.view}"><span>${escapeHtml(item.kind)}</span><strong>${escapeHtml(item.label.slice(0, 110))}</strong></button>`).join('') : '<p class="empty-state">No matching items.</p>';
}
function render() { renderTasks(); renderGoals(); renderVision(); renderLife(); renderNotes(); renderFinance(); renderCalendar(); renderErrands(); renderReview(); renderDailyReview(); renderHomeManagement(); renderHobbies(); renderCookbook(); renderDocuments(); renderCollections(); renderSettings(); renderGmailInbox(); renderDailySummary(); }
function navigate(view) {
  const target = document.getElementById(`view-${view}`); if (!target) return;
  $$('.view').forEach(section => section.classList.toggle('active-view', section === target));
  $$('.nav-link, .mobile-nav-link, .mobile-more-link').forEach(link => {
    const active = link.dataset.view === view;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  $('#mobile-more-open').classList.toggle('has-current', ['notes', 'finance', 'review', 'inspiration', 'life', 'backup','home-management','hobbies','cookbook','documents','collections','settings','errands'].includes(view));
  const label = { home: 'Overview', tasks: 'My tasks', notes: 'Notes', goals: 'Goals', finance: 'Finance', calendar: 'Plans', errands: 'Errands', review: 'Weekly review', backup: 'Backup', inspiration: 'Inspiration', life: 'Life list', 'home-management':'Home management', hobbies:'Hobbies', cookbook:'Cookbook', documents:'Renewals', collections:'Collections', settings:'Settings' }[view];
  $('#breadcrumb-current').textContent = label; history.replaceState(null, '', `#${view}`); window.scrollTo(0, 0);
  const heading = target.querySelector('h1');
  if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
}
function addTask(text, category = 'Personal', dueDate = '') { data.tasks.unshift({ id: Date.now(), text: text.trim(), category, dueDate, done: false }); save(); renderTasks(); }
function addGoal() {
  const text = prompt('What goal would you like to work toward?'); if (!text?.trim()) return;
  const period = prompt('Choose a rhythm: Daily, Weekly, Monthly, Quarterly, or Yearly', 'Weekly');
  if (!period) return;
  const normalized = periods.find(item => item.toLowerCase() === period.trim().toLowerCase());
  if (!normalized) { toast('Choose Daily, Weekly, Monthly, Quarterly, or Yearly.'); return; }
  data.goals.push({ id: Date.now(), period: normalized, text: text.trim(), done: false }); save(); renderGoals(); toast('Goal added. One step at a time.');
}
function editGoal(id) {
  const goal = data.goals.find(item => String(item.id) === String(id)); if (!goal) return;
  const text = prompt('Update this goal:', goal.text); if (text === null || !text.trim()) return;
  const periodInput = prompt('Choose a rhythm: Daily, Weekly, Monthly, Quarterly, or Yearly', goal.period);
  if (periodInput === null) return;
  const period = periods.find(item => item.toLowerCase() === periodInput.trim().toLowerCase());
  if (!period) { toast('Choose Daily, Weekly, Monthly, Quarterly, or Yearly.'); return; }
  const wasDoneThisPeriod = goalIsDone(goal), periodChanged = period !== goal.period;
  goal.text = text.trim(); goal.period = period;
  // A completed goal moved to a new cadence remains completed in the new cycle.
  if (periodChanged && wasDoneThisPeriod) { goal.done = true; goal.completedAt = localDate(); }
  save(); renderGoals(); toast('Goal updated.');
}
function addVision() {
  const text = prompt('What would you like to remember, dream about, or make space for?'); if (!text?.trim()) return;
  const image = prompt('Optional: paste an image URL, or leave blank.');
  data.vision.unshift({ id: Date.now(), text: text.trim(), image: image?.trim() || '', tag: 'A little inspiration' }); save(); renderVision();
}
function editVision(id) {
  const item = data.vision.find(row => String(row.id) === String(id)); if (!item) return;
  const text = prompt('Update this vision board note:', item.text); if (text === null || !text.trim()) return;
  const image = prompt('Image URL (leave blank to remove the image):', item.image || ''); if (image === null) return;
  const rawImage = image.trim(), safeImage = rawImage ? safeImageURL(rawImage) : '';
  if (rawImage && !safeImage) { toast('Use a valid http or https image URL, or leave it blank.'); return; }
  item.text = text.trim(); item.image = safeImage; save(); renderVision(); toast('Vision board item updated.');
}
function addLife() {
  const text = prompt(`Add something to your ${lifeFilter.toLowerCase()} list:`); if (!text?.trim()) return;
  data.life.push({ id: Date.now(), kind: lifeFilter, text: text.trim(), done: false }); save(); renderLife();
}
function editLife(id) {
  const item = data.life.find(row => String(row.id) === String(id)); if (!item) return;
  const text = prompt('Update this list item:', item.text); if (text === null || !text.trim()) return;
  item.text = text.trim(); save(); renderLife();
}
$('#today-date').textContent = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
$('#focus-input').value = data.focus;
$('#finance-month').value = localDate().slice(0, 7);
$('#transaction-date').value = localDate();
$('#event-date').value = localDate();
$('#meal-plan-date').value = localDate();
setMealPlanDateBounds();
function setTheme(theme) {
  const validTheme = ['dark', 'light', 'photo'].includes(theme) ? theme : 'dark';
  const nextTheme = { dark: 'light', light: 'photo', photo: 'dark' }[validTheme];
  const themeName = { dark: 'Dark mode', light: 'Light mode', photo: 'Photo mode' }[validTheme];
  document.documentElement.dataset.theme = validTheme;
  document.querySelector('meta[name="theme-color"]').content = validTheme === 'light' ? '#d2d1ce' : '#212121';
  $('#theme-icon').textContent = { dark: '\u263e', light: '\u2600', photo: '\u25a7' }[validTheme];
  $('#theme-toggle').setAttribute('aria-label', `${themeName}. Switch to ${nextTheme} mode`);
  $('#theme-toggle').title = `${themeName}. Switch to ${nextTheme} mode`;
  $('.theme-label').textContent = themeName;
  if (validTheme !== 'photo') stopPhotoRotation();
}
setTheme(localStorage.getItem(THEME_KEY) || 'dark');
render();

function applyPhoto(index) {
  const backdrop = $('#photo-backdrop');
  const path = personalPhotos[index];
  if (!backdrop || !path) return;
  const photoURL = uploadedPhotoURLs.get(path) || new URL(path.split('/').map(encodeURIComponent).join('/'), new URL('photos/', document.baseURI)).href;
  backdrop.style.opacity = '0';
  window.setTimeout(() => {
    backdrop.style.setProperty('--photo-image', `url("${photoURL}")`);
    backdrop.style.removeProperty('opacity');
  }, 120);
}
function validPhotoPath(path) {
  return typeof path === 'string'
    && /^(?:(?:moments|nature|places|people|other)\/)?[A-Za-z0-9][A-Za-z0-9._ -]*\.(?:jpe?g|png|webp|avif)$/i.test(path)
    && !path.includes('..');
}
function renderPhotoLibrary() {
  const target = $('#photo-library-list');
  if (!target) return;
  target.innerHTML = personalPhotos.length ? personalPhotos.map((path, index) => `<div class="photo-library-item"><span>${escapeHtml(path)}</span><div><button class="note-action" type="button" data-photo-move="${index}" data-direction="up" ${index === 0 || !photoRepoDirectory ? 'disabled' : ''} aria-label="Move ${escapeHtml(path)} earlier">↑</button><button class="note-action" type="button" data-photo-move="${index}" data-direction="down" ${index === personalPhotos.length - 1 || !photoRepoDirectory ? 'disabled' : ''} aria-label="Move ${escapeHtml(path)} later">↓</button><button class="note-action delete-note" type="button" data-photo-remove="${index}" ${!photoRepoDirectory ? 'disabled' : ''}>Remove</button></div></div>`).join('') : '<p class="empty-state">No photos in the rotation yet.</p>';
}
async function savePhotoManifest() {
  if (!photoRepoDirectory) throw new Error('Connect your repository folder to save this change.');
  const photosDirectory = await photoRepoDirectory.getDirectoryHandle('photos');
  let intervalSeconds = Math.round(photoIntervalMs / 1000);
  try { const handle = await photosDirectory.getFileHandle('manifest.json'); const old = JSON.parse(await (await handle.getFile()).text()); if (!old || !Array.isArray(old.photos)) throw new Error('The photo manifest is not in the expected format.'); intervalSeconds = Number(old.intervalSeconds) || intervalSeconds; }
  catch (error) { if (error.name !== 'NotFoundError') throw error; }
  const handle = await photosDirectory.getFileHandle('manifest.json', { create: true });
  const writable = await handle.createWritable(); await writable.write(`${JSON.stringify({ intervalSeconds, photos: personalPhotos }, null, 2)}\n`); await writable.close();
}
$('#photo-library-list')?.addEventListener('click', async event => {
  const move = event.target.closest('[data-photo-move]');
  if (move) {
    const index = Number(move.dataset.photoMove), next = index + (move.dataset.direction === 'up' ? -1 : 1);
    if (next < 0 || next >= personalPhotos.length) return;
    [personalPhotos[index], personalPhotos[next]] = [personalPhotos[next], personalPhotos[index]];
    try { await savePhotoManifest(); photoIndex = -1; startPhotoRotation(); toast('Photo order saved.'); }
    catch (error) { [personalPhotos[index], personalPhotos[next]] = [personalPhotos[next], personalPhotos[index]]; toast(error.message); }
    renderPhotoLibrary(); return;
  }
  const remove = event.target.closest('[data-photo-remove]');
  if (remove && confirm('Remove this photo from your library and repository?')) {
    const index = Number(remove.dataset.photoRemove), [path] = personalPhotos.splice(index, 1);
    try {
      if (!validPhotoPath(path)) throw new Error('That photo path is not supported.');
      await savePhotoManifest();
      const photosDir = await photoRepoDirectory.getDirectoryHandle('photos');
      const [category, filename] = path.includes('/') ? path.split('/') : ['', path];
      const dir = category ? await photosDir.getDirectoryHandle(category) : photosDir;
      let fileRemoved = true; try { await dir.removeEntry(filename); } catch { fileRemoved = false; }
      const objectURL = uploadedPhotoURLs.get(path); if (objectURL) { URL.revokeObjectURL(objectURL); uploadedPhotoURLs.delete(path); }
      photoIndex = -1; if (personalPhotos.length) startPhotoRotation(); toast(fileRemoved ? 'Photo removed from the library.' : 'Photo removed from rotation; its file could not be deleted.');
    } catch (error) { personalPhotos.splice(index, 0, path); toast(`Could not remove photo: ${error.message}`); }
    renderPhotoLibrary();
  }
});
function safePhotoFilename(name) {
  const extension = name.match(/\.(jpe?g|png|webp|avif)$/i)?.[0].toLowerCase();
  if (!extension) return '';
  const stem = name.slice(0, -extension.length).normalize('NFKC').replace(/[\\/]/g, '-').replace(/[^A-Za-z0-9._ -]/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '');
  return `${stem || 'photo'}${extension}`;
}
function stopPhotoRotation() {
  if (photoRotationTimer) window.clearInterval(photoRotationTimer);
  photoRotationTimer = null;
}
function startPhotoRotation() {
  stopPhotoRotation();
  if (!personalPhotos.length) {
    toast('Add photo filenames to photos/manifest.json to use Photo mode.');
    return;
  }
  if (photoIndex < 0) photoIndex = 0;
  applyPhoto(photoIndex);
  if (personalPhotos.length > 1) {
    photoRotationTimer = window.setInterval(() => {
      if (document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      photoIndex = (photoIndex + 1) % personalPhotos.length;
      applyPhoto(photoIndex);
    }, photoIntervalMs);
  }
}
async function loadPhotoManifest() {
  try {
    const response = await fetch(PHOTO_MANIFEST_URL, { cache: 'no-cache' });
    if (!response.ok) throw new Error('Photo manifest unavailable');
    const manifest = await response.json();
    const filenames = Array.isArray(manifest.photos) ? manifest.photos : [];
    personalPhotos = [...new Set(filenames.filter(validPhotoPath))];
    const seconds = Number(manifest.intervalSeconds);
    photoIntervalMs = (Number.isFinite(seconds) ? Math.min(3600, Math.max(10, seconds)) : 60) * 1000;
    if (document.documentElement.dataset.theme === 'photo') startPhotoRotation();
    renderPhotoLibrary();
  } catch {
    personalPhotos = [];
    renderPhotoLibrary();
    if (document.documentElement.dataset.theme === 'photo') toast('Could not load photos/manifest.json.');
  }
}
loadPhotoManifest();

async function readLocalPhotoManifest(directory) {
  try {
    const photosDirectory = await directory.getDirectoryHandle('photos');
    const handle = await photosDirectory.getFileHandle('manifest.json');
    const manifest = JSON.parse(await (await handle.getFile()).text());
    if (!manifest || !Array.isArray(manifest.photos)) throw new Error('The repository photo manifest is invalid. Fix it before editing photos.');
    const seconds = Number(manifest.intervalSeconds);
    return { photos: [...new Set(manifest.photos.filter(validPhotoPath))], interval: (Number.isFinite(seconds) ? Math.min(3600, Math.max(10, seconds)) : 60) * 1000 };
  } catch (error) {
    if (error.name === 'NotFoundError') return { photos: [], interval: 60000 };
    throw error;
  }
}
async function appendPhotoPaths(directory, paths) {
  const current = await readLocalPhotoManifest(directory), photosDirectory = await directory.getDirectoryHandle('photos');
  const additions = [...new Set(paths.filter(validPhotoPath))];
  if (additions.length !== paths.length) throw new Error('One or more saved photo paths are invalid.');
  for (const path of additions) {
    const [category, filename] = path.includes('/') ? path.split('/') : ['', path];
    const folder = category ? await photosDirectory.getDirectoryHandle(category) : photosDirectory;
    await folder.getFileHandle(filename);
  }
  const photos = [...new Set([...current.photos, ...additions])];
  const interval = current.interval;
  const manifestHandle = await photosDirectory.getFileHandle('manifest.json', { create: true });
  const writer = await manifestHandle.createWritable();
  await writer.write(`${JSON.stringify({ intervalSeconds: Math.round(interval / 1000), photos }, null, 2)}\n`);
  await writer.close();
  return { photos, interval };
}
$('#photo-manifest-retry').addEventListener('click', async () => {
  if (!photoRepoDirectory || !pendingPhotoPaths.length || $('#photo-manifest-retry').getAttribute('aria-disabled') === 'true') return;
  const button = $('#photo-manifest-retry');
  button.setAttribute('aria-disabled', 'true');
  $('#photo-library-status').textContent = 'Checking saved photo files and updating the rotation list...';
  try {
    const committed = await appendPhotoPaths(photoRepoDirectory, pendingPhotoPaths);
    pendingPhotoPaths = [];
    personalPhotos = committed.photos; photoIntervalMs = committed.interval; photoIndex = -1;
    button.hidden = true;
    saveThemePreference('photo'); setTheme('photo'); startPhotoRotation(); renderPhotoLibrary();
    $('#photo-library-status').textContent = 'Saved photos were added to the rotation. Commit and push the files when you are ready to publish them.';
  } catch (error) {
    $('#photo-library-status').textContent = `Could not update the photo rotation: ${error.message || 'check folder access and try again.'}`;
  } finally { button.removeAttribute('aria-disabled'); }
});

const mobileMoreDialog = $('#mobile-more-dialog');
$('#mobile-more-open').addEventListener('click', () => mobileMoreDialog.showModal());
$('#mobile-more-close').addEventListener('click', () => mobileMoreDialog.close());
mobileMoreDialog.addEventListener('click', event => { if (event.target === mobileMoreDialog) mobileMoreDialog.close(); });

$('#photo-connect-folder').addEventListener('click', async () => {
  if (pendingPhotoPaths.length) {
    $('#photo-library-status').textContent = 'Finish retrying the saved photos in the current repository before switching folders. Reloading clears this retry shortcut, but the image files remain in the original folder for manual manifest recovery.';
    return;
  }
  if (!window.showDirectoryPicker) {
    $('#photo-library-status').textContent = 'Direct folder uploads need Chrome or Edge. Open Daymark in one of those browsers to connect your repository.';
    return;
  }
  try {
    const directory = await window.showDirectoryPicker({ id: 'daymark-repository', mode: 'readwrite' });
    await Promise.all([directory.getFileHandle('index.html'), directory.getFileHandle('app.js')]);
    const localManifest = await readLocalPhotoManifest(directory);
    photoRepoDirectory = directory;
    personalPhotos = localManifest.photos; photoIntervalMs = localManifest.interval; photoIndex = -1;
    $('#photo-upload-open').disabled = false;
    $('#photo-library-status').textContent = 'Repository connected for this session. Choose a category, then upload your photos.';
    renderPhotoLibrary(); if (document.documentElement.dataset.theme === 'photo' && personalPhotos.length) startPhotoRotation();
  } catch (error) {
    if (error.name !== 'AbortError') $('#photo-library-status').textContent = 'Could not access that repository folder. Choose the Daymark project folder and allow file access.';
  }
});
$('#photo-upload-open').addEventListener('click', () => $('#photo-upload-input').click());
$('#photo-upload-input').addEventListener('change', async event => {
  const files = [...event.target.files];
  event.target.value = '';
  if (!files.length || !photoRepoDirectory) return;
  const supported = files.filter(file => /\.(?:jpe?g|png|webp|avif)$/i.test(file.name) && (!file.type || file.type.startsWith('image/')) && file.size > 0 && file.size <= 25 * 1024 * 1024);
  let rejected = files.length - supported.length;
  if (!supported.length) {
    $('#photo-library-status').textContent = 'Choose non-empty JPG, PNG, WebP, or AVIF photos up to 25 MB each.';
    return;
  }
  $('#photo-library-status').textContent = `Saving ${supported.length} ${supported.length === 1 ? 'photo' : 'photos'}...`;
  let savedPaths = [];
  $('#photo-upload-open').disabled = true;
  $('#photo-connect-folder').disabled = true;
  try {
    const photosDirectory = await photoRepoDirectory.getDirectoryHandle('photos', { create: true });
    try {
      const manifestHandle = await photosDirectory.getFileHandle('manifest.json');
      const current = JSON.parse(await (await manifestHandle.getFile()).text());
      if (!current || typeof current !== 'object' || !Array.isArray(current.photos)) throw new Error('manifest structure is invalid');
    } catch (error) {
      if (error.name !== 'NotFoundError') throw new Error('photos/manifest.json must be valid JSON with a photos list. Fix it before uploading more photos.');
    }
    const category = $('#photo-category').value;
    if (!['moments', 'nature', 'places', 'people', 'other'].includes(category)) throw new Error('Choose one of the supported photo categories.');
    const categoryDirectory = await photosDirectory.getDirectoryHandle(category, { create: true });
    for (const file of supported) {
      const safeName = safePhotoFilename(file.name);
      if (!safeName) { rejected++; continue; }
      const dot = safeName.lastIndexOf('.');
      const stem = safeName.slice(0, dot), extension = safeName.slice(dot);
      let filename = safeName, suffix = 2;
      while (true) {
        try {
          await categoryDirectory.getFileHandle(filename);
          filename = `${stem}-${suffix++}${extension}`;
        } catch (error) {
          if (error.name === 'NotFoundError') break;
          throw error;
        }
      }
      const handle = await categoryDirectory.getFileHandle(filename, { create: true });
      const writable = await handle.createWritable();
      await writable.write(file);
      await writable.close();
      const path = `${category}/${filename}`;
      savedPaths.push(path);
      uploadedPhotoURLs.set(path, URL.createObjectURL(file));
    }
    const committed = await appendPhotoPaths(photoRepoDirectory, [...pendingPhotoPaths, ...savedPaths]);
    pendingPhotoPaths = [];
    $('#photo-manifest-retry').hidden = true;
    personalPhotos = committed.photos;
    photoIntervalMs = committed.interval;
    if (savedPaths.length) {
      photoIndex = personalPhotos.length - 1;
      saveThemePreference('photo');
      setTheme('photo');
      startPhotoRotation();
    }
    renderPhotoLibrary();
    $('#photo-library-status').textContent = `${savedPaths.length} ${savedPaths.length === 1 ? 'photo' : 'photos'} saved to photos/${category}/ and added to the rotation.${rejected ? ` ${rejected} unsupported or oversized ${rejected === 1 ? 'file was' : 'files were'} skipped.` : ''} Commit and push the files when you are ready to publish them.`;
  } catch (error) {
    if (savedPaths.length) {
      pendingPhotoPaths = [...new Set([...pendingPhotoPaths, ...savedPaths])];
      $('#photo-manifest-retry').hidden = false;
      $('#photo-library-status').textContent = `Some photo files are saved in the repository, but could not be added to the rotation: ${error.message || 'manifest write failed.'} Use the retry button to finish without uploading them again.`;
    } else $('#photo-library-status').textContent = `Could not save the photos: ${error.message || 'check folder access and try again.'}`;
  } finally {
    $('#photo-upload-open').disabled = !photoRepoDirectory;
    $('#photo-connect-folder').disabled = false;
  }
});
window.addEventListener('beforeunload', () => uploadedPhotoURLs.forEach(url => URL.revokeObjectURL(url)));

document.addEventListener('click', async event => {
  const nav = event.target.closest('[data-view]');
  if (nav && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    if (nav.closest('#mobile-more-dialog')) mobileMoreDialog.close();
    navigate(nav.dataset.view);
  }
  const filter = event.target.closest('[data-filter]');
  if (filter) { taskFilter = filter.dataset.filter; $$('.filter-chip').forEach(chip => { const active = chip === filter; chip.classList.toggle('selected', active); chip.setAttribute('aria-pressed', String(active)); }); renderTasks(); }
  const editTask = event.target.closest('[data-edit-task]');
  if (editTask) {
    const task = data.tasks.find(item => String(item.id) === editTask.dataset.editTask);
    if (task) {
      editingTaskId = task.id; isEditingTask = true;
      $('#task-input').value = task.text || ''; $('#task-due-date').value = task.dueDate || '';
      const category = $('#task-category'), taskCategory = task.category || 'Personal', matchingOption = [...category.options].some(option => option.value === taskCategory);
      if (!matchingOption) { const option = document.createElement('option'); option.value = taskCategory; option.textContent = taskCategory; option.dataset.taskEditCategory = 'true'; category.append(option); }
      category.value = taskCategory;
      $('#task-save').textContent = 'Save changes'; $('#task-cancel-edit').hidden = false; $('#task-editing-status').textContent = `Editing: ${task.text}`;
      $('#task-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#task-input').focus();
    }
  }
  const editEvent = event.target.closest('[data-edit-event]');
  if (editEvent) {
    const item = data.calendar.find(row => String(row.id) === editEvent.dataset.editEvent);
    if (item) {
      editingEventId = item.id; isEditingEvent = true;
      $('#event-name').value = item.name || ''; $('#event-date').value = item.date || localDate(); $('#event-time').value = item.time || '';
      $('#event-repeat').value = ['none', 'daily', 'weekly', 'monthly'].includes(item.repeat) ? item.repeat : 'none';
      $('#event-place').value = item.place || ''; $('#event-people').value = item.people || ''; $('#event-prep').value = item.prep || ''; $('#event-reminder').checked = item.reminder !== false;
      $('#event-form-title').textContent = 'Edit plan details'; $('#event-save').textContent = 'Save changes'; $('#event-cancel-edit').hidden = false; $('#event-editing-status').textContent = `Editing: ${item.name}`;
      navigate('calendar'); $('#event-name').focus();
    }
  }
  const editErrand = event.target.closest('[data-errand-edit]');
  if (editErrand) {
    const item = data.errands.find(row => String(row.id) === editErrand.dataset.errandEdit);
    if (item) {
      // Each edit gets a fresh temporary option when the saved kind is custom.
      // Remove the previous one first so switching between custom kinds cannot
      // leave stale duplicate choices in the select.
      $$('#errand-kind option[data-errand-edit-kind]').forEach(option => option.remove());
      editingErrandId = item.id; isEditingErrand = true;
      $('#errand-name').value = item.name || ''; $('#errand-date').value = item.date || ''; $('#errand-place').value = item.place || ''; $('#errand-note').value = item.note || '';
      const kind = $('#errand-kind'), savedKind = item.kind || 'Other';
      if (![...kind.options].some(option => option.value === savedKind || option.textContent === savedKind)) { const option = document.createElement('option'); option.value = savedKind; option.textContent = savedKind; option.dataset.errandEditKind = 'true'; kind.append(option); }
      kind.value = savedKind; $('#errand-save').textContent = 'Save changes'; $('#errand-cancel-edit').hidden = false; $('#errand-editing-status').textContent = `Editing: ${item.name}`;
      $('#errand-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#errand-name').focus();
    }
  }
  const tab = event.target.closest('[data-list]');
  if (tab) { lifeFilter = tab.dataset.list; $$('.life-tab').forEach(button => { const active = button === tab; button.classList.toggle('selected', active); button.setAttribute('aria-pressed', String(active)); }); renderLife(); }
  const delTask = event.target.closest('[data-delete-task]');
  if (delTask && confirm('Delete this task? This cannot be undone.')) { data.tasks = data.tasks.filter(task => String(task.id) !== delTask.dataset.deleteTask); if (isEditingTask && String(editingTaskId) === delTask.dataset.deleteTask) resetTaskForm(); save(); renderTasks(); }
  const delGoal = event.target.closest('[data-remove-goal]');
  const editGoalButton = event.target.closest('[data-edit-goal]');
  if (editGoalButton) editGoal(editGoalButton.dataset.editGoal);
  if (delGoal && confirm('Delete this goal? This cannot be undone.')) { data.goals = data.goals.filter(goal => String(goal.id) !== delGoal.dataset.removeGoal); save(); renderGoals(); }
  const delVision = event.target.closest('[data-delete-vision]');
  const editVisionButton = event.target.closest('[data-edit-vision]');
  if (editVisionButton) editVision(editVisionButton.dataset.editVision);
  if (delVision && confirm('Delete this vision board item? This cannot be undone.')) { data.vision = data.vision.filter(item => String(item.id) !== delVision.dataset.deleteVision); save(); renderVision(); }
  const delLife = event.target.closest('[data-delete-life]');
  const editLifeButton = event.target.closest('[data-edit-life]');
  if (editLifeButton) editLife(editLifeButton.dataset.editLife);
  if (delLife && confirm('Delete this list item? This cannot be undone.')) { data.life = data.life.filter(item => String(item.id) !== delLife.dataset.deleteLife); save(); renderLife(); }
  const editNote = event.target.closest('[data-edit-note]');
  if (editNote) { const note = notes.find(item => item.id === Number(editNote.dataset.editNote)); if (note) { editingNoteId = note.id; $('#note-title').value = note.title; $('#note-body').value = note.body; $('#note-tags').value = (note.tags || []).join(', '); $('#note-editing-label').textContent = 'Editing an existing note'; $('#save-note').textContent = 'Update note'; $('#cancel-note').hidden = false; $('#note-title').focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }
  const delNote = event.target.closest('[data-delete-note]');
  if (delNote && confirm('Delete this note? This cannot be undone.')) { notes = notes.filter(note => note.id !== Number(delNote.dataset.deleteNote)); saveNotes(); renderNotes(); }
  const delTransaction = event.target.closest('[data-delete-transaction]');
  const editTransaction = event.target.closest('[data-edit-transaction]');
  if (editTransaction) {
    const item = data.finance.transactions.find(row => String(row.id) === editTransaction.dataset.editTransaction);
    if (item) {
      editingTransactionId = item.id; isEditingTransaction = true;
      $('#transaction-name').value = item.name || ''; $('#transaction-amount').value = item.amount ?? ''; $('#transaction-type').value = item.type === 'income' ? 'income' : 'expense';
      $('#transaction-category').value = item.category || ''; $('#transaction-date').value = item.date || localDate();
      $('#transaction-save').textContent = 'Save changes'; $('#transaction-cancel-edit').hidden = false;
      $('#transaction-editing-status').textContent = `Editing: ${item.name}`;
      $('#transaction-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#transaction-name').focus();
    }
  }
  if (delTransaction && confirm('Delete this transaction? This cannot be undone.')) { data.finance.transactions = data.finance.transactions.filter(item => String(item.id) !== delTransaction.dataset.deleteTransaction); if (isEditingTransaction && String(editingTransactionId) === delTransaction.dataset.deleteTransaction) resetTransactionForm(); save(); renderFinance(); }
  const delSavings = event.target.closest('[data-delete-savings]');
  const editSavings = event.target.closest('[data-edit-savings]');
  if (editSavings) {
    const goal = data.finance.savings.find(item => String(item.id) === editSavings.dataset.editSavings);
    if (goal) { const name = prompt('Update savings goal name:', goal.name); if (name === null || !name.trim()) return; const targetText = prompt('Update target amount:', String(goal.target)); if (targetText === null) return; const target = Number(targetText); if (!(target > 0) || !Number.isFinite(target)) { toast('Enter a target amount greater than zero.'); return; } goal.name = name.trim(); goal.target = target; save(); renderFinance(); toast('Savings goal updated. Your saved amount was kept.'); }
  }
  if (delSavings && confirm('Delete this savings goal? This cannot be undone.')) { data.finance.savings = data.finance.savings.filter(item => String(item.id) !== delSavings.dataset.deleteSavings); save(); renderFinance(); }
  const delCategoryBudget = event.target.closest('[data-delete-category-budget]');
  if (delCategoryBudget && confirm('Delete this category limit? This cannot be undone.')) { delete data.finance.categoryBudgets[delCategoryBudget.dataset.deleteCategoryBudget]; save(); renderFinance(); }
  const delBill = event.target.closest('[data-delete-bill]');
  const editBill = event.target.closest('[data-edit-bill]');
  if (editBill) {
    const item = data.finance.bills.find(row => String(row.id) === editBill.dataset.editBill);
    if (item) {
      editingBillId = item.id; isEditingBill = true; $('#bill-name').value = item.name || ''; $('#bill-amount').value = item.amount ?? ''; $('#bill-day').value = item.day || '';
      $('#bill-save').textContent = 'Save changes'; $('#bill-cancel-edit').hidden = false; $('#bill-editing-status').textContent = `Editing: ${item.name}. Paid status for each month will be kept.`;
      $('#bill-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#bill-name').focus();
    }
  }
  const recordBill = event.target.closest('[data-bill-record]');
  if (recordBill) {
    const bill = data.finance.bills.find(item => String(item.id) === recordBill.dataset.billRecord), month = $('#finance-month').value;
    if (!bill || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) { toast('Choose a valid month and bill first.'); return; }
    if (data.finance.transactions.some(transaction => String(transaction.recurringBillId) === String(bill.id) && transaction.billMonth === month)) { toast('This bill payment is already recorded for that month.'); renderFinance(); return; }
    const [year, monthNumber] = month.split('-').map(Number), lastDay = new Date(year, monthNumber, 0).getDate();
    const defaultDate = bill.day ? `${month}-${String(Math.min(Number(bill.day), lastDay)).padStart(2, '0')}` : month === localDate().slice(0, 7) ? localDate() : `${month}-01`;
    const amountText = prompt(`Actual payment for ${bill.name}:`, String(bill.amount)); if (amountText === null) return;
    const amount = Number(amountText); if (!(amount > 0) || !Number.isFinite(amount)) { toast('Enter an amount greater than zero.'); return; }
    const date = prompt('Payment date (YYYY-MM-DD):', defaultDate); if (date === null) return;
    const parsedDate = new Date(`${date}T12:00:00`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || localDate(parsedDate) !== date || date.slice(0, 7) !== month) { toast('Choose a valid payment date in the selected month.'); return; }
    data.finance.transactions.push({ id: Date.now() + Math.random(), name: bill.name, amount, type: 'expense', category: 'Bills', date, recurringBillId: bill.id, billMonth: month });
    data.finance.paidBills ||= {}; data.finance.paidBills[`${month}:${String(bill.id)}`] = true;
    save(); renderFinance(); toast('Bill payment recorded in Finance.');
  }
  if (delBill && confirm('Delete this recurring bill? This cannot be undone.')) { data.finance.bills = data.finance.bills.filter(item => String(item.id) !== delBill.dataset.deleteBill); if (isEditingBill && String(editingBillId) === delBill.dataset.deleteBill) resetBillForm(); save(); renderFinance(); }
  const contribute = event.target.closest('[data-contribute]');
  if (contribute) { const goal = data.finance.savings.find(item => item.id === Number(contribute.dataset.contribute)); const amount = Number(prompt(`How much are you adding to ${goal?.name || 'this goal'}?`)); if (goal && amount > 0) { goal.saved = Number(goal.saved) + amount; save(); renderFinance(); } }
  const delEvent = event.target.closest('[data-delete-event]');
  if (delEvent && confirm('Delete this calendar item? This cannot be undone.')) { data.calendar = data.calendar.filter(item => String(item.id) !== delEvent.dataset.deleteEvent); if (isEditingEvent && String(editingEventId) === delEvent.dataset.deleteEvent) resetEventForm(); save(); renderCalendar(); }
  const searchHit = event.target.closest('[data-search-view]');
  if (searchHit) { $('#global-search-dialog').close(); navigate(searchHit.dataset.searchView); }
  const dashboardMove = event.target.closest('[data-dashboard-move]');
  if (dashboardMove) {
    const order = data.settings.dashboardOrder, index = order.indexOf(dashboardMove.dataset.dashboardMove), next = index + (dashboardMove.dataset.direction === 'up' ? -1 : 1);
    if (index >= 0 && next >= 0 && next < order.length) { [order[index], order[next]] = [order[next], order[index]]; save(); renderSettings(); }
  }
  const useStock = event.target.closest('[data-inventory-use]');
  if (useStock) {
    const item = data.inventory.find(row => String(row.id) === useStock.dataset.inventoryUse), input = useStock.closest('.inventory-row')?.querySelector('[data-inventory-use-amount]');
    const amount = Number(input?.value), available = Number(item?.quantity);
    if (!item || !Number.isFinite(amount) || amount <= 0 || amount > available) { toast('Choose a positive amount no greater than the stock on hand.'); return; }
    item.quantity = Math.max(0, Number((available - amount).toFixed(8))); save(); renderHomeManagement(); renderCookbook();
  }
  const editStock = event.target.closest('[data-inventory-edit]');
  if (editStock) {
    const item = data.inventory.find(row => String(row.id) === editStock.dataset.inventoryEdit);
    if (item) {
      editingInventoryId = item.id; isEditingInventory = true;
      $('#inventory-name').value = item.name || ''; $('#inventory-room').value = item.room || 'Pantry';
      $('#inventory-quantity').value = Number(item.quantity) || 0; $('#inventory-unit').value = item.unit || '';
      $('#inventory-minimum').value = Number(item.minimum) || 0; $('#inventory-expiry').value = item.expiry || ''; $('#inventory-cost').value = '';
      $('#inventory-density').value = Number(item.density) > 0 ? item.density : '';
      $('#inventory-form-title').textContent = 'Edit a household item'; $('#inventory-save').textContent = 'Update household item'; $('#inventory-cancel-edit').hidden = false;
      $('#inventory-name').focus(); $('#inventory-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  const removeStock = event.target.closest('[data-inventory-delete]');
  if (removeStock && confirm('Remove this household item?')) { data.inventory = data.inventory.filter(row => String(row.id) !== removeStock.dataset.inventoryDelete); save(); renderHomeManagement(); renderCookbook(); }
  const editRoutine = event.target.closest('[data-routine-edit]');
  if (editRoutine) {
    const item = data.homeRoutines.find(row => String(row.id) === editRoutine.dataset.routineEdit);
    if (item) {
      editingHomeRoutineId = item.id; isEditingHomeRoutine = true; $('#home-routine-name').value = item.name || '';
      $('#home-routine-frequency').value = ['daily','weekly','monthly'].includes(item.frequency) ? item.frequency : 'weekly';
      $('#home-routine-save').textContent = 'Save changes'; $('#home-routine-cancel-edit').hidden = false;
      $('#home-routine-editing-status').textContent = `Editing: ${item.name}. Last-done date will be kept.`;
      $('#home-routine-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#home-routine-name').focus();
    }
  }
  const removeRoutine = event.target.closest('[data-routine-delete]');
  if (removeRoutine && confirm('Remove this home routine?')) { data.homeRoutines = data.homeRoutines.filter(row => String(row.id) !== removeRoutine.dataset.routineDelete); if (isEditingHomeRoutine && String(editingHomeRoutineId) === removeRoutine.dataset.routineDelete) resetHomeRoutineForm(); save(); renderHomeManagement(); }
  const editMaintenance = event.target.closest('[data-maintenance-edit]');
  if (editMaintenance) {
    const item = data.homeMaintenance.find(row => String(row.id) === editMaintenance.dataset.maintenanceEdit);
    if (item) {
      editingMaintenanceId = item.id; isEditingMaintenance = true;
      $('#maintenance-name').value = item.name || ''; $('#maintenance-area').value = item.area || ''; $('#maintenance-asset').value = item.assetId == null ? '' : String(item.assetId);
      $('#maintenance-date').value = item.due || ''; $('#maintenance-warranty').value = item.warrantyExpiry || '';
      const cadence = $('#maintenance-cadence');
      if (![...cadence.options].some(option => option.value === (item.cadence || ''))) { const option = document.createElement('option'); option.value = item.cadence; option.textContent = item.cadence; option.dataset.maintenanceEditCadence = 'true'; cadence.append(option); }
      cadence.value = item.cadence || ''; const custom = cadence.value === 'custom';
      $('#maintenance-custom-controls').hidden = !custom; $('#maintenance-custom-interval').required = custom;
      $('#maintenance-custom-interval').value = Number(item.intervalCount) || 2; $('#maintenance-custom-unit').value = ['days','weeks','months'].includes(item.intervalUnit) ? item.intervalUnit : 'months';
      $('#maintenance-cost').value = item.cost || ''; $('#maintenance-cost').disabled = true;
      $('#maintenance-note').value = item.note || ''; $('#maintenance-save').textContent = 'Save changes'; $('#maintenance-cancel-edit').hidden = false;
      $('#maintenance-editing-status').textContent = `Editing: ${item.name}. Existing completion history and Finance entries will be kept.`;
      $('#maintenance-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#maintenance-name').focus();
    }
  }
  const removeMaintenance = event.target.closest('[data-maintenance-delete]');
  if (removeMaintenance && confirm('Remove this maintenance record?')) { data.homeMaintenance = data.homeMaintenance.filter(row => String(row.id) !== removeMaintenance.dataset.maintenanceDelete); if (isEditingMaintenance && String(editingMaintenanceId) === removeMaintenance.dataset.maintenanceDelete) resetMaintenanceForm(); save(); renderHomeManagement(); }
  const editAsset = event.target.closest('[data-home-asset-edit]');
  if (editAsset) {
    const item = data.homeAssets.find(row => String(row.id) === editAsset.dataset.homeAssetEdit);
    if (item) {
      editingHomeAssetId = item.id; isEditingHomeAsset = true;
      $('#home-asset-name').value = item.name || ''; $('#home-asset-area').value = item.area || ''; $('#home-asset-model').value = item.makeModel || '';
      $('#home-asset-purchased').value = item.purchaseDate || ''; $('#home-asset-warranty').value = item.warrantyExpiry || '';
      $('#home-asset-serial').value = item.serial || ''; $('#home-asset-support').value = item.supportUrl || ''; $('#home-asset-note').value = item.note || '';
      $('#home-asset-save').textContent = 'Save changes'; $('#home-asset-cancel-edit').hidden = false;
      $('#home-asset-editing-status').textContent = `Editing: ${item.name}. Linked maintenance and service history will stay attached.`;
      $('#home-asset-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#home-asset-name').focus();
    }
  }
  const removeAsset = event.target.closest('[data-home-asset-delete]');
  if (removeAsset && confirm('Remove this home asset record and its attached local files? Its maintenance jobs will stay saved without an asset link.')) {
    const assetId = removeAsset.dataset.homeAssetDelete, originalAssets = data.homeAssets, originalMaintenance = data.homeMaintenance.map(job => ({ ...job }));
    data.homeMaintenance.forEach(job => { if (String(job.assetId) === assetId) job.assetId = null; });
    data.homeAssets = data.homeAssets.filter(row => String(row.id) !== assetId);
    if (!save()) { data.homeAssets = originalAssets; data.homeMaintenance = originalMaintenance; renderHomeManagement(); toast('The home asset was kept because its removal could not be saved.'); return; }
    if (isEditingHomeAsset && String(editingHomeAssetId) === assetId) resetHomeAssetForm();
    renderHomeManagement();
    try { await deleteHomeAssetAttachments(assetId); }
    catch { renderHomeAttachments(); toast('The asset was removed, but its local files are preserved below as unlinked attachments.'); }
  }
  const scheduleSeasonal = event.target.closest('[data-seasonal-schedule]');
  if (scheduleSeasonal) {
    const template = data.homeMaintenanceTemplates.find(row => row.id === Number(scheduleSeasonal.dataset.seasonalSchedule));
    if (template && !data.homeMaintenance.some(job => job.templateId === template.id && !job.done)) {
      const due = seasonalTemplateDate(template);
      if (!due) { toast('Choose a valid month for this seasonal job.'); return; }
      data.homeMaintenance.push({ id: Date.now(), templateId: template.id, name: template.name, area: template.area || '', season: template.period || '', due, warrantyExpiry: '', cadence: 'yearly', intervalCount: 1, intervalUnit: 'months', cost: 0, note: 'Seasonal maintenance', done: false });
      save(); renderHomeManagement(); toast('Seasonal maintenance scheduled.');
    }
  }
  const editSeasonal = event.target.closest('[data-seasonal-edit]');
  if (editSeasonal) {
    const item = data.homeMaintenanceTemplates.find(row => String(row.id) === editSeasonal.dataset.seasonalEdit);
    if (item) { editingSeasonalTemplateId = item.id; isEditingSeasonalTemplate = true; $('#seasonal-template-name').value = item.name || ''; $('#seasonal-template-area').value = item.area || ''; $('#seasonal-template-period').value = item.period || ''; $('#seasonal-template-month').value = String(item.month || 1); $('#seasonal-template-day').value = item.day || 1; $('#seasonal-template-save').textContent = 'Save changes'; $('#seasonal-template-cancel-edit').hidden = false; $('#seasonal-template-editing-status').textContent = `Editing: ${item.name}. Any scheduled maintenance job will stay unchanged.`; $('#seasonal-template-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#seasonal-template-name').focus(); }
  }
  const removeSeasonal = event.target.closest('[data-seasonal-delete]');
  if (removeSeasonal && confirm('Remove this seasonal template? Already scheduled maintenance will stay on your list.')) { data.homeMaintenanceTemplates = data.homeMaintenanceTemplates.filter(row => String(row.id) !== removeSeasonal.dataset.seasonalDelete); if (isEditingSeasonalTemplate && String(editingSeasonalTemplateId) === removeSeasonal.dataset.seasonalDelete) resetSeasonalTemplateForm(); save(); renderSeasonalTemplates(); }
  const editHobby = event.target.closest('[data-hobby-edit]');
  if (editHobby) {
    const item = data.hobbies.find(row => String(row.id) === editHobby.dataset.hobbyEdit);
    if (item) {
      editingHobbyId = item.id; isEditingHobby = true; $('#hobby-name').value = item.name || ''; $('#hobby-focus').value = item.focus || '';
      $('#hobby-start').value = item.start || ''; $('#hobby-target').value = item.target || ''; $('#hobby-notes').value = item.notes || ''; $('#hobby-resources').value = (item.resources || []).join('\n');
      $('#hobby-form-title').textContent = 'Edit hobby path'; $('#hobby-save').textContent = 'Save changes'; $('#hobby-cancel-edit').hidden = false;
      $('#hobby-editing-status').textContent = `Editing: ${item.name}. Practice sessions, milestones, and projects will stay with this hobby.`;
      $('#hobby-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#hobby-name').focus();
    }
  }
  const removeHobby = event.target.closest('[data-hobby-delete]');
  if (removeHobby && confirm('Remove this hobby and its practice history?')) { data.hobbies = data.hobbies.filter(row => String(row.id) !== removeHobby.dataset.hobbyDelete); if (isEditingHobby && String(editingHobbyId) === removeHobby.dataset.hobbyDelete) resetHobbyForm(); if (isEditingHobbyProject && String(editingHobbyProjectHobbyId) === removeHobby.dataset.hobbyDelete) resetHobbyProjectForm(); save(); renderHobbies(); }
  const editHobbySession = event.target.closest('[data-hobby-session-edit]');
  if (editHobbySession) {
    const [hobbyId, sessionId] = editHobbySession.dataset.hobbySessionEdit.split(':'), hobby = data.hobbies.find(row => String(row.id) === hobbyId), session = hobby?.sessions?.find(row => String(row.id) === sessionId);
    if (session) {
      const date = prompt('Practice date (YYYY-MM-DD):', session.date || localDate()); if (date === null) return;
      const parsedDate = new Date(`${date}T12:00:00`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || localDate(parsedDate) !== date || date > localDate()) { toast('Choose a valid practice date that is not in the future.'); return; }
      const minutesText = prompt('Minutes practiced (1–1440):', String(session.minutes)); if (minutesText === null) return;
      const minutes = Number(minutesText); if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) { toast('Enter a whole number of minutes from 1 to 1440.'); return; }
      const note = prompt('Practice note (optional):', session.note || ''); if (note === null) return;
      Object.assign(session, { date, minutes, note: note.trim().slice(0,400) }); save(); renderHobbies(); toast('Practice session updated.');
    }
  }
  const removeHobbySession = event.target.closest('[data-hobby-session-delete]');
  if (removeHobbySession && confirm('Remove this practice session?')) {
    const [hobbyId, sessionId] = removeHobbySession.dataset.hobbySessionDelete.split(':');
    const hobby = data.hobbies.find(row => String(row.id) === hobbyId);
    if (hobby) { hobby.sessions = (hobby.sessions || []).filter(row => String(row.id) !== sessionId); save(); renderHobbies(); }
  }
  const editMilestone = event.target.closest('[data-milestone-edit]');
  if (editMilestone) {
    const [hobbyId, milestoneId] = editMilestone.dataset.milestoneEdit.split(':'), hobby = data.hobbies.find(row => String(row.id) === hobbyId), milestone = hobby?.milestones?.find(row => String(row.id) === milestoneId);
    if (milestone) { const title = prompt('Update this hobby milestone:', milestone.title); if (title === null || !title.trim()) return; milestone.title = title.trim().slice(0,120); save(); renderHobbies(); toast('Milestone updated.'); }
  }
  const removeMilestone = event.target.closest('[data-milestone-delete]');
  if (removeMilestone && confirm('Remove this hobby milestone?')) {
    const [hobbyId, milestoneId] = removeMilestone.dataset.milestoneDelete.split(':'), hobby = data.hobbies.find(row => String(row.id) === hobbyId);
    if (hobby) { hobby.milestones = (hobby.milestones || []).filter(row => String(row.id) !== milestoneId); save(); renderHobbies(); }
  }
  const editHobbyTemplate = event.target.closest('[data-hobby-template-edit]');
  if (editHobbyTemplate) {
    const item = data.hobbyProjectTemplates.find(row => String(row.id) === editHobbyTemplate.dataset.hobbyTemplateEdit);
    if (item) { editingHobbyTemplateId = item.id; isEditingHobbyTemplate = true; $('#hobby-template-name').value = item.name || ''; $('#hobby-template-checkpoints').value = (item.checkpoints || []).join('\n'); $('#hobby-template-save').textContent = 'Save changes'; $('#hobby-template-cancel-edit').hidden = false; $('#hobby-template-editing-status').textContent = `Editing: ${item.name}. Projects already started will keep their current checkpoints.`; $('#hobby-template-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#hobby-template-name').focus(); }
  }
  const removeHobbyTemplate = event.target.closest('[data-hobby-template-delete]');
  if (removeHobbyTemplate && confirm('Remove this reusable plan? Existing hobby projects will stay as they are.')) { data.hobbyProjectTemplates = data.hobbyProjectTemplates.filter(row => String(row.id) !== removeHobbyTemplate.dataset.hobbyTemplateDelete); if (isEditingHobbyTemplate && String(editingHobbyTemplateId) === removeHobbyTemplate.dataset.hobbyTemplateDelete) resetHobbyTemplateForm(); save(); renderHobbies(); }
  const removeRecipe = event.target.closest('[data-recipe-delete]');
  if (removeRecipe && confirm('Remove this recipe?')) { data.recipes = data.recipes.filter(row => row.id !== Number(removeRecipe.dataset.recipeDelete)); save(); renderCookbook(); }
  const editRecipe = event.target.closest('[data-recipe-edit]');
  if (editRecipe) {
    const recipe = data.recipes.find(row => row.id === Number(editRecipe.dataset.recipeEdit));
    if (recipe) { editingRecipeId = recipe.id; $('#recipe-name').value = recipe.name; $('#recipe-source').value = recipe.source || ''; $('#recipe-ingredients').value = (recipe.ingredients || []).join('\n'); $('#recipe-substitutions').value = (recipe.substitutions || []).map(item => `${item.ingredient} = ${item.substitute}`).join('\n'); $('#recipe-steps').value = recipe.steps || ''; $('#recipe-personal-notes').value = recipe.personalNotes || ''; $('#recipe-rating').value = recipe.rating || ''; $('#recipe-status').value = recipe.status || 'try'; $('#recipe-save').textContent = 'Update recipe'; $('#recipe-cancel').hidden = false; $('#recipe-name').focus(); }
  }
  const editMeal = event.target.closest('[data-meal-edit]');
  if (editMeal) {
    const item = data.mealPlan.find(row => String(row.id) === editMeal.dataset.mealEdit);
    if (item) {
      editingMealPlanId = item.id; isEditingMealPlan = true; $('#meal-plan-date').value = item.date || localDate();
      const kindSelect = $('#meal-plan-kind'), savedKind = item.kind || 'Dinner'; $$('#meal-plan-kind option[data-meal-edit-kind]').forEach(option => option.remove());
      if (![...kindSelect.options].some(option => option.value === savedKind || option.textContent === savedKind)) { const option = document.createElement('option'); option.value = savedKind; option.textContent = savedKind; option.dataset.mealEditKind = 'true'; kindSelect.append(option); }
      kindSelect.value = savedKind;
      const recipeSelect = $('#meal-plan-recipe'); $$('#meal-plan-recipe option[data-meal-edit-recipe]').forEach(option => option.remove());
      const recipeValue = String(item.recipeId ?? '');
      if (recipeValue && ![...recipeSelect.options].some(option => option.value === recipeValue)) { const option = document.createElement('option'); option.value = `__missing:${item.id}`; option.textContent = `${item.recipeName || 'Saved recipe'} (no longer in cookbook)`; option.dataset.mealEditRecipe = 'true'; recipeSelect.append(option); }
      recipeSelect.value = recipeValue && [...recipeSelect.options].some(option => option.value === recipeValue) ? recipeValue : `__missing:${item.id}`;
      $('#meal-plan-note').value = item.note || ''; $('#meal-plan-save').textContent = 'Save changes'; $('#meal-plan-cancel-edit').hidden = false;
      $('#meal-plan-editing-status').textContent = `Editing: ${item.recipeName || 'planned meal'}.`; $('#meal-plan-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#meal-plan-date').focus();
    }
  }
  const removeMeal = event.target.closest('[data-meal-delete]');
  if (removeMeal && confirm('Remove this meal from the plan?')) { data.mealPlan = data.mealPlan.filter(row => String(row.id) !== removeMeal.dataset.mealDelete); if (isEditingMealPlan && String(editingMealPlanId) === removeMeal.dataset.mealDelete) resetMealPlanForm(); save(); renderMealPlan(); }
  const removeErrand = event.target.closest('[data-errand-delete]');
  if (removeErrand && confirm('Remove this errand?')) { data.errands = data.errands.filter(row => String(row.id) !== removeErrand.dataset.errandDelete); if (isEditingErrand && String(editingErrandId) === removeErrand.dataset.errandDelete) resetErrandForm(); save(); renderErrands(); }
  const editProject = event.target.closest('[data-project-edit]');
  if (editProject) {
    const hobby = data.hobbies.find(row => String(row.id) === editProject.dataset.projectHobby), project = hobby?.projects?.find(row => String(row.id) === editProject.dataset.projectEdit);
    if (hobby && project) {
      editingHobbyProjectId = project.id; editingHobbyProjectHobbyId = hobby.id; isEditingHobbyProject = true;
      $('#hobby-project-hobby').value = String(hobby.id); $('#hobby-project-title').value = project.name || ''; $('#hobby-project-due').value = project.target || ''; $('#hobby-project-note').value = project.notes || '';
      $('#hobby-project-first-step').value = ''; $('#hobby-project-first-step-label').hidden = true;
      $('#hobby-project-form-title').textContent = 'Edit longer project'; $('#hobby-project-save').textContent = 'Save changes'; $('#hobby-project-cancel-edit').hidden = false;
      $('#hobby-project-editing-status').textContent = `Editing: ${project.name}. Existing checkpoints and progress will be kept.`;
      $('#hobby-project-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#hobby-project-title').focus();
    }
  }
  const removeProject = event.target.closest('[data-project-delete]');
  if (removeProject && confirm('Remove this hobby project and its checkpoints?')) { const hobby = data.hobbies.find(row => String(row.id) === removeProject.dataset.projectHobby); if (hobby) { hobby.projects = (hobby.projects || []).filter(project => String(project.id) !== removeProject.dataset.projectDelete); if (isEditingHobbyProject && String(editingHobbyProjectId) === removeProject.dataset.projectDelete) resetHobbyProjectForm(); save(); renderHobbies(); } }
  const markRecipe = event.target.closest('[data-recipe-made]');
  if (markRecipe) { const recipe = data.recipes.find(row => row.id === Number(markRecipe.dataset.recipeMade)); if (recipe) { recipe.status = 'made'; recipe.madeAt = localDate(); save(); renderCookbook(); } }
  const editDocument = event.target.closest('[data-document-edit]');
  if (editDocument) {
    const item = data.documents.find(row => String(row.id) === editDocument.dataset.documentEdit);
    if (item) {
      editingDocumentId = item.id; isEditingDocument = true;
      $('#document-name').value = item.name || ''; $('#document-renewal').value = item.renewal || ''; $('#document-note').value = item.note || '';
      const kind = $('#document-kind'), savedKind = item.kind || 'Other';
      $$('#document-kind option[data-document-edit-kind]').forEach(option => option.remove());
      if (![...kind.options].some(option => option.value === savedKind || option.textContent === savedKind)) { const option = document.createElement('option'); option.value = savedKind; option.textContent = savedKind; option.dataset.documentEditKind = 'true'; kind.append(option); }
      kind.value = savedKind; $('#document-save').textContent = 'Save changes'; $('#document-cancel-edit').hidden = false;
      $('#document-editing-status').textContent = `Editing: ${item.name}`;
      $('#document-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#document-name').focus();
    }
  }
  const removeDocument = event.target.closest('[data-document-delete]');
  if (removeDocument && confirm('Remove this renewal reminder?')) { data.documents = data.documents.filter(row => String(row.id) !== removeDocument.dataset.documentDelete); if (isEditingDocument && String(editingDocumentId) === removeDocument.dataset.documentDelete) resetDocumentForm(); save(); renderDocuments(); }
  const editCollection = event.target.closest('[data-collection-edit]');
  if (editCollection) {
    const item = data.collections.find(row => String(row.id) === editCollection.dataset.collectionEdit);
    if (item) { editingCollectionId = item.id; isEditingCollection = true; $('#collection-title').value = item.title || ''; $('#collection-note').value = item.note || ''; const category = $('#collection-category'), savedCategory = item.category || 'Other'; $$('#collection-category option[data-collection-edit-category]').forEach(option => option.remove()); if (![...category.options].some(option => option.value === savedCategory || option.textContent === savedCategory)) { const option = document.createElement('option'); option.value = savedCategory; option.textContent = savedCategory; option.dataset.collectionEditCategory = 'true'; category.append(option); } category.value = savedCategory; $('#collection-save').textContent = 'Save changes'; $('#collection-cancel-edit').hidden = false; $('#collection-editing-status').textContent = `Editing: ${item.title}`; $('#collection-form').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#collection-title').focus(); }
  }
  const removeCollection = event.target.closest('[data-collection-delete]');
  if (removeCollection && confirm('Remove this saved item?')) { data.collections = data.collections.filter(row => String(row.id) !== removeCollection.dataset.collectionDelete); if (isEditingCollection && String(editingCollectionId) === removeCollection.dataset.collectionDelete) resetCollectionForm(); save(); renderCollections(); }
  if (event.target.closest('#export-notes')) exportNotes();
  if (event.target.closest('#meal-shopping-to-errands')) addMealShoppingErrands();
  if (event.target.closest('#backup-export')) downloadBackup();
  if (event.target.closest('#cancel-note')) resetNoteForm();
  if (event.target.closest('#quick-add') || event.target.closest('#task-plus')) { navigate('tasks'); $('#task-input').focus(); }
  if (event.target.closest('#goal-add')) addGoal();
  if (event.target.closest('#vision-add')) addVision();
  if (event.target.closest('#list-add')) addLife();
  const toastButton = event.target.closest('[data-toast]'); if (toastButton) toast(toastButton.dataset.toast);
  if (event.target.closest('#shuffle-note')) $('#daily-note').textContent = reminders[Math.floor(Math.random() * reminders.length)];
  if (event.target.closest('#save-focus')) { data.focus = $('#focus-input').value.trim(); save(); toast(data.focus ? 'Your focus is saved.' : 'Focus cleared. Take the day as it comes.'); }
  if (event.target.closest('#theme-toggle')) {
    const next = { dark: 'light', light: 'photo', photo: 'dark' }[document.documentElement.dataset.theme] || 'light';
    saveThemePreference(next);
    setTheme(next);
    if (next === 'photo') startPhotoRotation();
  }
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
  const record = { name: $('#transaction-name').value.trim(), amount, type: $('#transaction-type').value, category: $('#transaction-category').value.trim(), date: $('#transaction-date').value };
  if (isEditingTransaction) {
    const current = data.finance.transactions.find(item => String(item.id) === String(editingTransactionId));
    if (!current) { resetTransactionForm(); toast('That transaction is no longer in the list.'); return; }
    if (current.recurringBillId) {
      const oldMonth = current.billMonth || String(current.date || '').slice(0,7), nextMonth = record.date.slice(0,7);
      if (oldMonth !== nextMonth && data.finance.transactions.some(item => item !== current && String(item.recurringBillId) === String(current.recurringBillId) && item.billMonth === nextMonth)) { toast('That bill payment is already recorded for the new month.'); return; }
      if (oldMonth !== nextMonth) { data.finance.paidBills ||= {}; delete data.finance.paidBills[`${oldMonth}:${String(current.recurringBillId)}`]; delete data.finance.paidBills[`${oldMonth}:${escapeHtml(current.recurringBillId)}`]; data.finance.paidBills[`${nextMonth}:${String(current.recurringBillId)}`] = true; current.billMonth = nextMonth; }
    }
    Object.assign(current, record); save(); resetTransactionForm(); renderFinance(); toast('Transaction updated.'); return;
  }
  data.finance.transactions.push({ id: Date.now(), ...record });
  save(); resetTransactionForm(); renderFinance(); toast('Transaction saved.');
});
function resetTransactionForm() {
  editingTransactionId = null; isEditingTransaction = false; $('#transaction-form').reset(); $('#transaction-date').value = localDate();
  $('#transaction-save').textContent = '＋ Save transaction'; $('#transaction-cancel-edit').hidden = true; $('#transaction-editing-status').textContent = '';
}
$('#transaction-cancel-edit').addEventListener('click', resetTransactionForm);
function parseCsv(text) {
  text = String(text).replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  let commaCount = 0, tabCount = 0, semicolonCount = 0, inHeaderQuote = false;
  for (let i = 0; i < firstLine.length; i++) {
    const char = firstLine[i];
    if (inHeaderQuote && char === '"' && firstLine[i + 1] === '"') { i++; continue; }
    if (char === '"') inHeaderQuote = !inHeaderQuote;
    else if (!inHeaderQuote && char === ',') commaCount++;
    else if (!inHeaderQuote && char === '\t') tabCount++;
    else if (!inHeaderQuote && char === ';') semicolonCount++;
  }
  const delimiter = tabCount > commaCount && tabCount >= semicolonCount ? '\t' : semicolonCount > commaCount ? ';' : ',';
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted && char === '"' && text[i + 1] === '"') { field += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === delimiter) { row.push(field.trim()); field = ''; }
    else if (!quoted && (char === '\n' || char === '\r')) { if (char === '\r' && text[i + 1] === '\n') i++; row.push(field.trim()); if (row.some(value => value)) rows.push(row); row = []; field = ''; }
    else field += char;
  }
  if (quoted) throw new Error('A quoted field is not closed.');
  row.push(field.trim()); if (row.some(value => value)) rows.push(row);
  return rows;
}
function reviewRowsMarkup(items, renderItem) {
  const visible = items.slice(0,12), remaining = items.slice(12);
  return `${visible.length ? `<ul>${visible.map(renderItem).join('')}</ul>` : ''}${remaining.length ? `<details><summary>Review remaining ${remaining.length} rows</summary><ul>${remaining.map(renderItem).join('')}</ul></details>` : ''}`;
}
function clearFinanceImport() { pendingFinanceImport = []; $('#finance-csv-preview').innerHTML = ''; $('#finance-csv-duplicates-label').hidden = true; $('#finance-csv-include-duplicates').checked = false; $('#finance-csv-commit').disabled = true; $('#finance-csv-cancel').hidden = true; $('#finance-csv-input').value = ''; }
$('#finance-csv-input').addEventListener('change', async event => {
  const file = event.target.files[0]; pendingFinanceImport = []; $('#finance-csv-commit').disabled = true;
  $('#finance-csv-preview').innerHTML = ''; $('#finance-csv-duplicates-label').hidden = true; $('#finance-csv-include-duplicates').checked = false;
  if (!file) return;
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error('CSV files must be smaller than 5 MB.');
    const rows = parseCsv(await file.text());
    if (rows.length > 5001) throw new Error('Import up to 5,000 rows at a time.');
    const headers = (rows.shift() || []).map(value => value.toLowerCase());
    const index = key => headers.indexOf(key);
    if (['date','description','amount','type','category'].some(key => index(key) < 0)) throw new Error('CSV headers must include date, description, amount, type, category.');
    const rejected = [], seen = new Set();
    rows.forEach((row, rowIndex) => {
      const date = row[index('date')], description = row[index('description')], amount = parseFinanceCsvAmount(row[index('amount')] || '');
      const type = (row[index('type')] || '').toLowerCase(), category = row[index('category')] || 'Imported';
      const parsedDate = new Date(`${date}T00:00:00`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || Number.isNaN(parsedDate.getTime()) || localDate(parsedDate) !== date || !(amount > 0) || !description || !['expense','income'].includes(type)) { rejected.push(rowIndex + 2); return; }
      const record = { date, name: description.slice(0,80), amount, type, category: category.slice(0,60) };
      const key = financeImportKey(record), possibleDuplicate = seen.has(key) || data.finance.transactions.some(item => financeImportKey(item) === key);
      if (possibleDuplicate) record.possibleDuplicate = true;
      seen.add(key); pendingFinanceImport.push(record);
    });
    const duplicates = pendingFinanceImport.filter(item => item.possibleDuplicate).length;
    const previewRows = pendingFinanceImport.slice(0,12), remainingRows = pendingFinanceImport.slice(12);
    const formatRows = list => `<ul>${list.map(item => `<li>${escapeHtml(item.date)} · ${escapeHtml(item.name)} · ${escapeHtml(item.type)} · ${money(item.amount)}${item.category ? ` · ${escapeHtml(item.category)}` : ''}${item.possibleDuplicate ? ' · possible duplicate' : ''}</li>`).join('')}</ul>`;
    $('#finance-csv-preview').innerHTML = `<p>Review ${pendingFinanceImport.length} valid row${pendingFinanceImport.length === 1 ? '' : 's'}${rejected.length ? `. Skipped invalid row${rejected.length === 1 ? '' : 's'}: ${rejected.join(', ')}` : ''}. Possible exact duplicates: ${duplicates}.</p>${previewRows.length ? formatRows(previewRows) : ''}${remainingRows.length ? `<details><summary>Review remaining ${remainingRows.length} rows</summary>${formatRows(remainingRows)}</details>` : ''}`;
    $('#finance-csv-duplicates-label').hidden = !duplicates;
    $('#finance-csv-duplicates-label').querySelector('span').textContent = duplicates ? `Include ${duplicates} possible duplicate${duplicates === 1 ? '' : 's'}` : 'Include possible duplicate rows';
    $('#finance-csv-commit').disabled = !pendingFinanceImport.some(item => !item.possibleDuplicate); $('#finance-csv-cancel').hidden = false;
  } catch (error) { $('#finance-csv-preview').textContent = error.message || 'Could not read this CSV.'; $('#finance-csv-cancel').hidden = false; }
});
$('#finance-csv-include-duplicates').addEventListener('change', event => {
  $('#finance-csv-commit').disabled = !pendingFinanceImport.some(item => !item.possibleDuplicate) && !event.target.checked;
});
function financeImportKey(item) {
  const date = String(item.date || ''), name = String(item.name ?? item.description ?? '').trim().toLowerCase();
  const amount = Number(item.amount); const type = String(item.type || '').toLowerCase();
  const category = String(item.category || 'Imported').trim().toLowerCase();
  return `${date}|${name}|${Number.isFinite(amount) ? amount.toFixed(2) : ''}|${type}|${category}`;
}
function parseFinanceCsvAmount(value) {
  let normalized = String(value).trim().replace(/^(?:[A-Z]{3}\s*|[$₹€£]\s*)/i, '');
  if (normalized.includes(',')) {
    if (!/^-?\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?$/.test(normalized)) return NaN;
    normalized = normalized.replace(/,/g, '');
  }
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(normalized)) return NaN;
  return Number(normalized);
}
$('#finance-csv-commit').addEventListener('click', () => {
  if (!pendingFinanceImport.length) return;
  const includeDuplicates = Boolean($('#finance-csv-include-duplicates')?.checked);
  const seen = new Set(data.finance.transactions.map(financeImportKey)), rows = [];
  for (const item of pendingFinanceImport) {
    const key = financeImportKey(item), duplicate = item.possibleDuplicate || seen.has(key);
    if (!duplicate || includeDuplicates) rows.push(item);
    seen.add(key);
  }
  if (!rows.length) { toast('No new transactions to import.'); return; }
  const duplicateCount = pendingFinanceImport.length - rows.length, total = rows.filter(item => item.type === 'expense').reduce((sum,item) => sum + item.amount,0);
  if (!confirm(`Import ${rows.length} reviewed row(s), including ${money(total)} in expenses${duplicateCount ? `; skip ${duplicateCount} possible duplicate(s)` : ''}?`)) return;
  data.finance.transactions.push(...rows.map(({ possibleDuplicate, ...item }, index) => ({ ...item, id: Date.now() + index + Math.random() })));
  save(); clearFinanceImport(); renderFinance(); toast(`${rows.length} reviewed finance ${rows.length === 1 ? 'row' : 'rows'} imported.`);
});
$('#finance-csv-cancel').addEventListener('click', clearFinanceImport);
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
  event.preventDefault(); const record = { name: $('#bill-name').value.trim(), amount: Number($('#bill-amount').value), day: Number($('#bill-day').value) || null };
  if (!(record.amount > 0)) return;
  if (isEditingBill) {
    const current = data.finance.bills.find(item => String(item.id) === String(editingBillId));
    if (!current) { resetBillForm(); toast('That recurring bill is no longer in the list.'); return; }
    Object.assign(current, record); save(); resetBillForm(); renderFinance(); toast('Recurring bill updated. Its monthly paid status was kept.'); return;
  }
  data.finance.bills.push({ id: Date.now(), ...record });
  save(); resetBillForm(); renderFinance(); toast('Recurring bill added.');
});
function resetBillForm() {
  editingBillId = null; isEditingBill = false; $('#bill-form').reset();
  $('#bill-save').textContent = '＋ Add bill'; $('#bill-cancel-edit').hidden = true; $('#bill-editing-status').textContent = '';
}
$('#bill-cancel-edit').addEventListener('click', resetBillForm);
function clearBillImport(clearText = true) {
  pendingBillImport = []; $('#bill-import-preview').innerHTML = ''; $('#bill-import-commit').disabled = true; $('#bill-import-cancel').hidden = true;
  if (clearText) $('#bill-import-text').value = '';
}
$('#bill-import-form').addEventListener('submit', event => {
  event.preventDefault(); pendingBillImport = []; $('#bill-import-commit').disabled = true; $('#bill-import-cancel').hidden = false;
  const text = $('#bill-import-text').value;
  if (!text.trim()) { $('#bill-import-preview').textContent = 'Paste a bill list to review.'; return; }
  let rows;
  try { rows = parseCsv(text); } catch (error) { $('#bill-import-preview').textContent = error.message; return; }
  if (rows.length < 2) { $('#bill-import-preview').textContent = 'Add a header row and at least one bill.'; return; }
  if (rows.length > 201) { $('#bill-import-preview').textContent = 'Review up to 200 recurring bills at a time.'; return; }
  const headers = rows.shift().map(value => value.trim().toLowerCase()), index = key => headers.indexOf(key);
  if (['name', 'amount', 'day'].some(key => index(key) < 0)) { $('#bill-import-preview').textContent = 'Include these CSV headers: name, amount, day.'; return; }
  const seen = new Set(), duplicates = [], invalid = [];
  rows.forEach((row, rowIndex) => {
    const name = (row[index('name')] || '').trim(), amountText = (row[index('amount')] || '').trim();
    const cleanAmount = amountText.replace(/^(?:INR|USD|EUR|GBP|Rs\.?)[\s]*/i, '').replace(/[₹$€£,\s]/g, ''), amount = /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(cleanAmount) ? Number(cleanAmount) : Number.NaN;
    const rawDay = (row[index('day')] || '').trim(), day = rawDay ? Number(rawDay) : null;
    if (!name || name.length > 60 || !Number.isFinite(amount) || amount <= 0 || (rawDay && (!Number.isInteger(day) || day < 1 || day > 31))) { invalid.push(rowIndex + 2); return; }
    const key = `${name.toLowerCase()}|${day || ''}`;
    const exists = data.finance.bills.some(bill => `${bill.name.toLowerCase()}|${Number(bill.day) || ''}` === key);
    if (exists || seen.has(key)) { duplicates.push(rowIndex + 2); return; }
    seen.add(key); pendingBillImport.push({ name, amount, day });
  });
  const total = pendingBillImport.reduce((sum, bill) => sum + bill.amount, 0);
  const preview = reviewRowsMarkup(pendingBillImport, bill => `<li>${escapeHtml(bill.name)} · ${money(bill.amount)}${bill.day ? ` · day ${bill.day}` : ' · variable day'}</li>`);
  const notes = [pendingBillImport.length ? `${pendingBillImport.length} new bill${pendingBillImport.length === 1 ? '' : 's'} ready (${money(total)} combined monthly amount)` : 'No new bills to add.', duplicates.length ? `${duplicates.length} duplicate row${duplicates.length === 1 ? '' : 's'} skipped` : '', invalid.length ? `${invalid.length} invalid row${invalid.length === 1 ? '' : 's'} skipped: ${invalid.join(', ')}` : ''].filter(Boolean).join('. ');
  $('#bill-import-preview').innerHTML = `<p>${escapeHtml(notes)}</p>${preview}`;
  $('#bill-import-commit').disabled = !pendingBillImport.length;
});
$('#bill-import-commit').addEventListener('click', () => {
  if (!pendingBillImport.length) return;
  if (!confirm(`Add ${pendingBillImport.length} reviewed recurring bill(s)? These will be reminders only and will not create Finance transactions.`)) return;
  data.finance.bills.push(...pendingBillImport.map((bill,index) => ({ ...bill, id: Date.now() + index + Math.random() })));
  const count = pendingBillImport.length; save(); clearBillImport(); renderFinance(); toast(`${count} recurring ${count === 1 ? 'bill' : 'bills'} added.`);
});
$('#bill-import-cancel').addEventListener('click', () => clearBillImport());
$('#bill-import-text').addEventListener('input', () => {
  if (!pendingBillImport.length) return;
  pendingBillImport = []; $('#bill-import-commit').disabled = true; $('#bill-import-cancel').hidden = true; $('#bill-import-preview').textContent = 'List changed. Review it again before adding bills.';
});
$('#savings-add').addEventListener('click', () => {
  const name = prompt('What are you saving for?'); if (!name?.trim()) return;
  const target = Number(prompt('What is your savings target?')); if (!(target > 0)) { toast('Enter a target greater than zero.'); return; }
  data.finance.savings.push({ id: Date.now(), name: name.trim(), target, saved: 0 }); save(); renderFinance();
});
function logHouseholdCost(name, category, amount) {
  if (!(amount > 0)) return;
  data.finance.transactions.push({ id: Date.now() + Math.random(), name, amount, type: 'expense', category, date: localDate() });
}
$('#inventory-form').addEventListener('submit', event => {
  event.preventDefault();
  const wasEditing = isEditingInventory;
  const name = $('#inventory-name').value.trim(), room = $('#inventory-room').value, cost = Number($('#inventory-cost').value) || 0;
  const existing = wasEditing ? data.inventory.find(item => String(item.id) === String(editingInventoryId)) : data.inventory.find(item => item.name.toLowerCase() === name.toLowerCase() && item.room === room);
  if (wasEditing && !existing) { resetInventoryForm(); toast('That household item is no longer in the list.'); return; }
  const densityText = $('#inventory-density').value.trim(), density = densityText ? Number(densityText) : null;
  if (densityText && (!Number.isFinite(density) || density < 0.01 || density > 20)) { toast('Enter an ingredient density from 0.01 to 20 g/ml, or leave it blank.'); return; }
  const item = { id: existing?.id || Date.now(), name, room, quantity: Number($('#inventory-quantity').value), unit: $('#inventory-unit').value.trim(), minimum: Number($('#inventory-minimum').value) || 0, expiry: $('#inventory-expiry').value || '', density };
  if (existing) Object.assign(existing, item); else data.inventory.unshift(item);
  if (cost) logHouseholdCost(name, /pantry|kitchen/i.test(room) ? 'Groceries' : 'Household', cost);
  save(); resetInventoryForm(); render(); toast(wasEditing ? 'Household item updated.' : 'Household stock saved.');
});
function resetInventoryForm() {
  editingInventoryId = null; isEditingInventory = false; $('#inventory-form').reset(); $('#inventory-quantity').value = 1; $('#inventory-minimum').value = 1;
  $('#inventory-density').value = '';
  $('#inventory-form-title').textContent = 'Add a household item'; $('#inventory-save').textContent = 'Save household item'; $('#inventory-cancel-edit').hidden = true;
}
$('#inventory-cancel-edit').addEventListener('click', resetInventoryForm);
$('#inventory-import-form').addEventListener('submit', event => {
  event.preventDefault();
  pendingInventoryImport = []; $('#inventory-import-commit').disabled = true; $('#inventory-import-cancel').hidden = false;
  const text = $('#inventory-import-text').value;
  if (text.length > 200000) { $('#inventory-import-preview').textContent = 'Paste a grocery list smaller than 200 KB.'; return; }
  let rows;
  try { rows = parseCsv(text); } catch (error) { $('#inventory-import-preview').textContent = error.message; return; }
  if (rows.length > 501) { $('#inventory-import-preview').textContent = 'Import up to 500 rows at a time.'; return; }
  const invalid = [], duplicateRows = [], seenImportKeys = new Set();
  rows.forEach((row, index) => {
    const [rawName, rawQuantity, rawUnit, rawRoom, rawMinimum, rawExpiry, rawDensity] = row.map(value => value.trim());
    if (!rawName) { invalid.push(index + 1); return; }
    const matchedArea = ['Pantry','Kitchen','Bathroom','Cleaning','Hall','Bedroom','Other'].find(value => value.toLowerCase() === (rawRoom || '').toLowerCase());
    if (rawRoom && !matchedArea) { invalid.push(index + 1); return; }
    const area = matchedArea || 'Pantry';
    const quantity = rawQuantity ? Number(rawQuantity) : 1, minimum = rawMinimum ? Number(rawMinimum) : 1;
    const density = rawDensity ? Number(rawDensity) : null;
    const validDate = !rawExpiry || (/^\d{4}-\d{2}-\d{2}$/.test(rawExpiry) && localDate(new Date(`${rawExpiry}T00:00:00`)) === rawExpiry);
    if (!Number.isFinite(quantity) || quantity < 0 || !Number.isFinite(minimum) || minimum < 0 || !validDate || (rawDensity && (!Number.isFinite(density) || density < 0.01 || density > 20))) { invalid.push(index + 1); return; }
    const name = rawName.slice(0,80), importKey = `${name.toLowerCase()}|${area.toLowerCase()}`;
    if (seenImportKeys.has(importKey)) { duplicateRows.push(index + 1); return; }
    seenImportKeys.add(importKey);
    const current = data.inventory.find(item => item.name.toLowerCase() === name.toLowerCase() && item.room === area);
    pendingInventoryImport.push({ id: current?.id || Date.now() + index, name, room: area, quantity, unit: (rawUnit || 'item').slice(0,20), minimum, expiry: rawExpiry || '', ...(density ? { density } : {}), updatesExisting: Boolean(current) });
  });
  $('#inventory-import-preview').innerHTML = `<p>${pendingInventoryImport.length} valid row${pendingInventoryImport.length === 1 ? '' : 's'} ready${invalid.length ? `; skipped malformed row${invalid.length === 1 ? '' : 's'} ${invalid.join(', ')}` : ''}${duplicateRows.length ? `; skipped repeated item row${duplicateRows.length === 1 ? '' : 's'} ${duplicateRows.join(', ')}` : ''}.</p>${reviewRowsMarkup(pendingInventoryImport, item => `<li>${escapeHtml(item.name)} · ${escapeHtml(item.room)} · ${Number(item.quantity)} ${escapeHtml(item.unit)}${item.updatesExisting ? ' · will update existing stock' : ' · new item'}</li>`)}`;
  $('#inventory-import-commit').disabled = !pendingInventoryImport.length;
});
function clearInventoryImport(clearText = true) {
  pendingInventoryImport = []; $('#inventory-import-preview').innerHTML = ''; $('#inventory-import-commit').disabled = true; $('#inventory-import-cancel').hidden = true; if (clearText) $('#inventory-import-text').value = '';
}
$('#inventory-import-commit').addEventListener('click', () => {
  if (!pendingInventoryImport.length) return;
  if (!confirm(`Apply ${pendingInventoryImport.length} reviewed household item row(s)? Existing matching items will be updated.`)) return;
  for (const record of pendingInventoryImport) {
    const current = data.inventory.find(item => item.id === record.id);
    const { updatesExisting, ...saved } = record;
    if (current) Object.assign(current, saved); else data.inventory.push(saved);
  }
  const count = pendingInventoryImport.length; save(); clearInventoryImport(); renderHomeManagement(); renderCookbook(); toast(`${count} household ${count === 1 ? 'item' : 'items'} imported.`);
});
$('#inventory-import-cancel').addEventListener('click', () => clearInventoryImport(false));
$('#inventory-import-text').addEventListener('input', () => {
  if (!pendingInventoryImport.length) return;
  pendingInventoryImport = []; $('#inventory-import-commit').disabled = true; $('#inventory-import-cancel').hidden = true;
  $('#inventory-import-preview').textContent = 'List changed. Review the new rows before adding them.';
});
function sameStockLine(name, area, unit, item) {
  if (String(item.name || '').trim().toLowerCase() !== name.trim().toLowerCase() || (item.room || item.area) !== area) return false;
  const incomingName = String(unit || 'item').trim().toLowerCase(), savedName = String(item.unit || item.existingUnit || 'item').trim().toLowerCase();
  const incoming = unitAmount(incomingName), saved = unitAmount(savedName);
  return incoming && saved ? incoming.group === saved.group : incomingName === savedName;
}
function clearReceiptImport(clearText = true) {
  pendingReceiptImport = []; $('#receipt-import-preview').innerHTML = ''; $('#receipt-import-commit').disabled = true; $('#receipt-import-cancel').hidden = true;
  if (clearText) { $('#receipt-import-form').reset(); $('#receipt-date').value = localDate(); }
}
$('#receipt-date').value = localDate();
let receiptOcrObjectUrl = null;
const receiptOcrAvailable = typeof window.TextDetector === 'function';
const receiptOcrFallbackMessage = 'This browser does not expose the experimental TextDetector API. Use your device’s photo text-copy feature, then paste CSV or tab-separated item rows below.';
if (!receiptOcrAvailable) $('#receipt-ocr-status').textContent = receiptOcrFallbackMessage;
$('#receipt-ocr-image').addEventListener('change', event => {
  const file = event.target.files?.[0], image = $('#receipt-ocr-preview');
  $('#receipt-ocr-rows').replaceChildren(); $('#receipt-ocr-review').disabled = true; $('#receipt-ocr-run').disabled = !file || !receiptOcrAvailable;
  if (receiptOcrObjectUrl) URL.revokeObjectURL(receiptOcrObjectUrl);
  receiptOcrObjectUrl = null; image.hidden = true; image.removeAttribute('src');
  if (!file) { $('#receipt-ocr-status').textContent = receiptOcrAvailable ? '' : receiptOcrFallbackMessage; return; }
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    event.target.value = ''; $('#receipt-ocr-run').disabled = true;
    $('#receipt-ocr-status').textContent = 'Choose a JPG, PNG, WebP, or AVIF image smaller than 12 MB.'; return;
  }
  receiptOcrObjectUrl = URL.createObjectURL(file); image.src = receiptOcrObjectUrl; image.hidden = false;
  $('#receipt-ocr-status').textContent = receiptOcrAvailable ? 'Image ready. Choose “Read text on this device” to continue.' : `${receiptOcrFallbackMessage} The selected image remains only in this tab.`;
});
$('#receipt-ocr-run').addEventListener('click', async () => {
  const file = $('#receipt-ocr-image').files?.[0], image = $('#receipt-ocr-preview'), Detector = window.TextDetector;
  if (!file || !receiptOcrObjectUrl) return;
  if (typeof Detector !== 'function') { $('#receipt-ocr-status').textContent = 'This browser does not provide native text recognition. Use its photo text-copy feature, then paste CSV or tab-separated item rows in the receipt form below.'; return; }
  $('#receipt-ocr-run').disabled = true; $('#receipt-ocr-review').disabled = true; $('#receipt-ocr-status').textContent = 'Reading receipt text. This may take a moment…';
  try {
    await image.decode();
    if (typeof Detector.availability === 'function' && await Detector.availability({ languages: ['en'] }) === 'unavailable') throw new Error('Text recognition is unavailable for English on this device.');
    const detector = typeof Detector.create === 'function' ? await Detector.create({ languages: ['en'] }) : new Detector();
    const detected = await detector.detect(image);
    const allBlocks = detected.filter(item => typeof item.rawValue === 'string' && item.rawValue.trim()).sort((a, b) => (a.boundingBox?.y || 0) - (b.boundingBox?.y || 0) || (a.boundingBox?.x || 0) - (b.boundingBox?.x || 0)), blocks = allBlocks.slice(0, 200);
    if (!blocks.length) { $('#receipt-ocr-status').textContent = 'No text was recognized. Try a sharper, well-lit image or use the paste importer below.'; return; }
    $('#receipt-ocr-rows').innerHTML = blocks.map((item, index) => `<div class="inventory-row receipt-ocr-row"><label class="receipt-ocr-include"><input type="checkbox" data-ocr-include checked aria-label="Include detected line ${index + 1}">Include line ${index + 1}</label><div class="receipt-ocr-fields"><label>Item text<input type="text" name="ocr-item-name" data-ocr-name value="${escapeHtml(item.rawValue.trim())}" maxlength="180" autocomplete="off" required></label><label>Quantity<input type="number" name="ocr-item-quantity" data-ocr-quantity min="0.001" step="any" inputmode="decimal" required></label><label>Unit<input type="text" name="ocr-item-unit" data-ocr-unit maxlength="20" placeholder="each, g, bag" autocomplete="off" required></label><label>Price<input type="number" name="ocr-item-price" data-ocr-price min="0" step="0.01" inputmode="decimal" required></label><label>Area<select name="ocr-item-area" data-ocr-area><option>Pantry</option><option>Kitchen</option><option>Bathroom</option><option>Cleaning</option><option>Hall</option><option>Bedroom</option><option>Other</option></select></label></div></div>`).join('');
    $('#receipt-ocr-review').disabled = false;
    $('#receipt-ocr-status').textContent = `${blocks.length} text line${blocks.length === 1 ? '' : 's'} detected${allBlocks.length > blocks.length ? '; showing the first 200 lines' : ''}. Correct the item, quantity, unit, and price; remove totals and other non-item lines before sending them to the normal receipt review.`;
  } catch (error) {
    $('#receipt-ocr-status').textContent = `${error.message || 'Text recognition failed.'} You can still use the CSV or tab-separated receipt importer below.`;
  } finally { $('#receipt-ocr-run').disabled = false; }
});
$('#receipt-ocr-review').addEventListener('click', () => {
  const rows = $$('.receipt-ocr-row').filter(row => row.querySelector('[data-ocr-include]').checked);
  if (!rows.length) { $('#receipt-ocr-status').textContent = 'Select at least one detected item line to review.'; return; }
  if (!$('#receipt-date').value) { $('#receipt-ocr-status').textContent = 'Enter the purchase date in the receipt form, then send these lines to review again.'; $('#receipt-date').focus(); return; }
  const quote = value => `"${String(value).replace(/"/g, '""')}"`;
  const values = rows.map(row => ['name', 'quantity', 'unit', 'price', 'area'].map(field => row.querySelector(`[data-ocr-${field}]`).value.trim()));
  const invalidRow = values.findIndex(([name, quantity, unit, price, area]) => !name || !(Number(quantity) > 0) || !unit || price === '' || !Number.isFinite(Number(price)) || Number(price) < 0 || !area);
  if (invalidRow >= 0) { const invalidControl = [...rows[invalidRow].querySelectorAll('[data-ocr-name], [data-ocr-quantity], [data-ocr-unit], [data-ocr-price], [data-ocr-area]')].find(control => !control.checkValidity()); invalidControl?.reportValidity(); $('#receipt-ocr-status').textContent = `Complete and check the required values on line ${invalidRow + 1}.`; return; }
  $('#receipt-import-text').value = [['name', 'quantity', 'unit', 'price', 'area'], ...values].map(line => line.map(quote).join(',')).join('\n');
  $('#receipt-import-form').requestSubmit(); $('#receipt-import-preview').scrollIntoView({ block: 'nearest' });
});
window.addEventListener('pagehide', () => { if (receiptOcrObjectUrl) URL.revokeObjectURL(receiptOcrObjectUrl); }, { once: true });
$('#receipt-import-form').addEventListener('submit', event => {
  event.preventDefault(); pendingReceiptImport = []; $('#receipt-import-commit').disabled = true; $('#receipt-import-cancel').hidden = false;
  const text = $('#receipt-import-text').value;
  if (text.length > 200000) { $('#receipt-import-preview').textContent = 'Paste a receipt smaller than 200 KB.'; return; }
  const date = $('#receipt-date').value, validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && localDate(new Date(`${date}T00:00:00`)) === date;
  if (!validDate) { $('#receipt-import-preview').textContent = 'Choose a valid purchase date.'; return; }
  let rows;
  try { rows = parseCsv(text); } catch (error) { $('#receipt-import-preview').textContent = error.message; return; }
  if (rows.length < 2) { $('#receipt-import-preview').textContent = 'Add a header row and at least one item.'; return; }
  if (rows.length > 501) { $('#receipt-import-preview').textContent = 'Review up to 500 receipt items at a time.'; return; }
  const headers = rows.shift().map(value => value.trim().toLowerCase()), index = key => headers.indexOf(key);
  if (['name', 'quantity', 'unit', 'price', 'area'].some(key => index(key) < 0)) { $('#receipt-import-preview').textContent = 'Include these CSV headers: name, quantity, unit, price, area.'; return; }
  const validAreas = ['Pantry','Kitchen','Bathroom','Cleaning','Hall','Bedroom','Other'], invalid = [];
  rows.forEach((row, rowIndex) => {
    const name = (row[index('name')] || '').trim(), quantity = Number(row[index('quantity')]), unit = (row[index('unit')] || 'item').trim(), priceText = (row[index('price')] || '').trim();
    const cleanPrice = priceText.replace(/^(?:INR|USD|EUR|GBP|Rs\.?)[\s]*/i, '').replace(/[₹$€£,\s]/g, '');
    const price = priceText ? (/^(?:\d+\.?\d*|\.\d{1,2})$/.test(cleanPrice) ? Number(cleanPrice) : Number.NaN) : 0;
    const rawArea = (row[index('area')] || '').trim(), area = validAreas.find(value => value.toLowerCase() === rawArea.toLowerCase()) || (rawArea ? '' : 'Pantry');
    if (!name || !(quantity > 0) || !Number.isFinite(quantity) || !Number.isFinite(price) || price < 0 || unit.length > 20 || !area) { invalid.push(rowIndex + 2); return; }
    const incomingUnit = unitAmount(unit);
    const existing = data.inventory.find(item => sameStockLine(name, area, unit, item));
    const repeated = existing ? null : pendingReceiptImport.find(item => sameStockLine(name, area, unit, item));
    const matched = existing || repeated;
    const existingUnitName = matched ? String(matched.unit || matched.existingUnit || 'item') : unit;
    const existingUnit = matched ? unitAmount(existingUnitName) : incomingUnit;
    const stockIncrement = matched && incomingUnit && existingUnit ? quantity * incomingUnit.factor / existingUnit.factor : quantity;
    pendingReceiptImport.push({ name: name.slice(0,80), quantity, unit: unit.slice(0,20), area, price, existingId: existing?.id || null, joinsRepeatedLine: Boolean(repeated), stockIncrement, existingUnit: existingUnitName });
  });
  const total = pendingReceiptImport.reduce((sum,item) => sum + item.price, 0);
  const moneyRows = reviewRowsMarkup(pendingReceiptImport, item => `<li>${escapeHtml(item.name)} · +${item.quantity} ${escapeHtml(item.unit)} · ${item.price ? money(item.price) : 'no price'} · ${item.existingId ? `adds ${Number(item.stockIncrement.toFixed(6))} ${escapeHtml(item.existingUnit)} to current stock` : item.joinsRepeatedLine ? `adds ${Number(item.stockIncrement.toFixed(6))} ${escapeHtml(item.existingUnit)} to the same imported stock entry` : 'new stock entry'}</li>`);
  $('#receipt-import-preview').innerHTML = `<p>${pendingReceiptImport.length} item row${pendingReceiptImport.length === 1 ? '' : 's'} ready${invalid.length ? `; skipped invalid line${invalid.length === 1 ? '' : 's'} ${invalid.join(', ')}` : ''}. The Finance expense will be ${money(total)}${$('#receipt-vendor').value.trim() ? ` at ${escapeHtml($('#receipt-vendor').value.trim())}` : ''}.</p>${moneyRows}`;
  $('#receipt-import-commit').disabled = !pendingReceiptImport.length;
});
$('#receipt-import-commit').addEventListener('click', () => {
  if (!pendingReceiptImport.length) return;
  const total = pendingReceiptImport.reduce((sum,item) => sum + item.price, 0), vendor = $('#receipt-vendor').value.trim();
  if (!confirm(`Apply ${pendingReceiptImport.length} reviewed receipt row(s), add ${money(total)} to Finance, and increase matching stock?`)) return;
  for (const record of pendingReceiptImport) {
    const current = record.existingId ? data.inventory.find(item => item.id === record.existingId) : data.inventory.find(item => sameStockLine(record.name, record.area, record.existingUnit, item));
    if (current) current.quantity = Number(current.quantity || 0) + record.stockIncrement;
    else data.inventory.push({ id: Date.now() + Math.random(), name: record.name, room: record.area, quantity: record.quantity, unit: record.unit, minimum: 1, expiry: '' });
  }
  if (total > 0) data.finance.transactions.push({ id: Date.now() + Math.random(), name: vendor ? `${vendor} grocery receipt` : 'Grocery receipt', amount: total, type: 'expense', category: 'Groceries', date: $('#receipt-date').value });
  const count = pendingReceiptImport.length; save(); clearReceiptImport(); renderHomeManagement(); renderCookbook(); renderFinance(); toast(`${count} receipt ${count === 1 ? 'item' : 'items'} recorded.`);
});
$('#receipt-import-cancel').addEventListener('click', () => clearReceiptImport());
$('#receipt-import-form').addEventListener('input', event => {
  if (!pendingReceiptImport.length || event.target.id === 'receipt-import-preview') return;
  pendingReceiptImport = []; $('#receipt-import-commit').disabled = true; $('#receipt-import-cancel').hidden = true; $('#receipt-import-preview').textContent = 'Receipt changed. Review the updated rows before applying.';
});
$('#inventory-room-filter').addEventListener('change', renderHomeManagement);
$('#home-routine-form').addEventListener('submit', event => {
  event.preventDefault(); const record = { name: $('#home-routine-name').value.trim(), frequency: $('#home-routine-frequency').value };
  if (isEditingHomeRoutine) {
    const current = data.homeRoutines.find(item => String(item.id) === String(editingHomeRoutineId));
    if (!current) { resetHomeRoutineForm(); toast('That home routine is no longer in the list.'); return; }
    Object.assign(current, record); save(); resetHomeRoutineForm(); renderHomeManagement(); toast('Home routine updated.'); return;
  }
  data.homeRoutines.push({ id: Date.now(), ...record, lastDone: '' });
  save(); resetHomeRoutineForm(); renderHomeManagement();
});
function resetHomeRoutineForm() {
  editingHomeRoutineId = null; isEditingHomeRoutine = false; $('#home-routine-form').reset();
  $('#home-routine-save').textContent = 'Add routine'; $('#home-routine-cancel-edit').hidden = true; $('#home-routine-editing-status').textContent = '';
}
$('#home-routine-cancel-edit').addEventListener('click', resetHomeRoutineForm);
$('#maintenance-form').addEventListener('submit', event => {
  event.preventDefault(); const name = $('#maintenance-name').value.trim(), cost = Number($('#maintenance-cost').value) || 0;
  const cadence = $('#maintenance-cadence').value, intervalCount = Number($('#maintenance-custom-interval').value), intervalUnit = $('#maintenance-custom-unit').value;
  if (cadence === 'custom' && (!Number.isInteger(intervalCount) || intervalCount < 1 || intervalCount > 365)) { toast('Choose a repeat interval from 1 to 365.'); return; }
  const record = { name, area: $('#maintenance-area').value.trim(), assetId: Number($('#maintenance-asset').value) || null, due: $('#maintenance-date').value, warrantyExpiry: $('#maintenance-warranty').value, cadence, intervalCount: cadence === 'custom' ? intervalCount : 1, intervalUnit: cadence === 'custom' ? intervalUnit : 'months', cost, note: $('#maintenance-note').value.trim() };
  if (isEditingMaintenance) {
    const current = data.homeMaintenance.find(item => String(item.id) === String(editingMaintenanceId));
    if (!current) { resetMaintenanceForm(); toast('That maintenance record is no longer in the list.'); return; }
    // The amount was recorded in Finance when the job was created. Keep it and
    // all completion/service history unchanged while editing descriptive fields.
    record.cost = current.cost || 0;
    Object.assign(current, record); save(); resetMaintenanceForm(); renderHomeManagement(); toast('Maintenance record updated.'); return;
  }
  data.homeMaintenance.push({ id: Date.now(), ...record, done: false, completionHistory: [] });
  if (cost) logHouseholdCost(name, 'Home maintenance', cost);
  save(); resetMaintenanceForm(); renderHomeManagement(); renderFinance(); toast('Maintenance reminder saved.');
});
function resetMaintenanceForm() {
  editingMaintenanceId = null; isEditingMaintenance = false; $('#maintenance-form').reset();
  $$('#maintenance-cadence option[data-maintenance-edit-cadence]').forEach(option => option.remove());
  $('#maintenance-custom-controls').hidden = true; $('#maintenance-custom-interval').required = false; $('#maintenance-cost').disabled = false;
  $('#maintenance-save').textContent = 'Save maintenance job'; $('#maintenance-cancel-edit').hidden = true; $('#maintenance-editing-status').textContent = '';
}
$('#maintenance-cancel-edit').addEventListener('click', resetMaintenanceForm);
$('#home-asset-form').addEventListener('submit', event => {
  event.preventDefault();
  const rawSupport = $('#home-asset-support').value.trim(), supportUrl = rawSupport ? safeImageURL(rawSupport) : '';
  if (rawSupport && !supportUrl) { toast('Support links must be valid http or https URLs.'); return; }
  const record = { name: $('#home-asset-name').value.trim(), area: $('#home-asset-area').value.trim(), makeModel: $('#home-asset-model').value.trim(), purchaseDate: $('#home-asset-purchased').value, warrantyExpiry: $('#home-asset-warranty').value, serial: $('#home-asset-serial').value.trim(), supportUrl, note: $('#home-asset-note').value.trim() };
  if (isEditingHomeAsset) {
    const current = data.homeAssets.find(item => String(item.id) === String(editingHomeAssetId));
    if (!current) { resetHomeAssetForm(); toast('That home asset is no longer in the list.'); return; }
    Object.assign(current, record); save(); resetHomeAssetForm(); renderHomeManagement(); toast('Home asset updated.'); return;
  }
  data.homeAssets.push({ id: Date.now() + Math.random(), ...record });
  save(); resetHomeAssetForm(); renderHomeManagement(); toast('Home asset saved in this browser.');
});
function resetHomeAssetForm() {
  editingHomeAssetId = null; isEditingHomeAsset = false; $('#home-asset-form').reset();
  $('#home-asset-save').textContent = 'Save home asset'; $('#home-asset-cancel-edit').hidden = true; $('#home-asset-editing-status').textContent = '';
}
$('#home-asset-cancel-edit').addEventListener('click', resetHomeAssetForm);
$('#seasonal-template-form').addEventListener('submit', event => {
  event.preventDefault();
  const record = { name: $('#seasonal-template-name').value.trim(), area: $('#seasonal-template-area').value.trim(), period: $('#seasonal-template-period').value.trim(), month: Number($('#seasonal-template-month').value), day: Number($('#seasonal-template-day').value) };
  if (isEditingSeasonalTemplate) { const current = data.homeMaintenanceTemplates.find(item => String(item.id) === String(editingSeasonalTemplateId)); if (!current) { resetSeasonalTemplateForm(); toast('That seasonal template is no longer in the list.'); return; } Object.assign(current, record); save(); resetSeasonalTemplateForm(); renderSeasonalTemplates(); toast('Seasonal template updated. Scheduled maintenance stayed unchanged.'); return; }
  data.homeMaintenanceTemplates.push({ id: Date.now(), ...record });
  save(); resetSeasonalTemplateForm(); renderSeasonalTemplates(); toast('Seasonal template saved.');
});
function resetSeasonalTemplateForm() { editingSeasonalTemplateId = null; isEditingSeasonalTemplate = false; $('#seasonal-template-form').reset(); $('#seasonal-template-save').textContent = 'Save seasonal template'; $('#seasonal-template-cancel-edit').hidden = true; $('#seasonal-template-editing-status').textContent = ''; }
$('#seasonal-template-cancel-edit').addEventListener('click', resetSeasonalTemplateForm);
$('#maintenance-cadence').addEventListener('change', () => {
  const custom = $('#maintenance-cadence').value === 'custom';
  $('#maintenance-custom-controls').hidden = !custom;
  $('#maintenance-custom-interval').required = custom;
});
$('#hobby-form').addEventListener('submit', event => {
  event.preventDefault(); const resources = $('#hobby-resources').value.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
  if (resources.some(value => !safeImageURL(value))) { toast('Learning links must be valid http or https URLs.'); return; }
  const record = { name: $('#hobby-name').value.trim(), focus: $('#hobby-focus').value.trim(), start: $('#hobby-start').value, target: $('#hobby-target').value, notes: $('#hobby-notes').value.trim(), resources: resources.slice(0,20) };
  if (isEditingHobby) {
    const current = data.hobbies.find(item => String(item.id) === String(editingHobbyId));
    if (!current) { resetHobbyForm(); toast('That hobby path is no longer in the list.'); return; }
    Object.assign(current, record); save(); resetHobbyForm(); renderHobbies(); toast('Hobby path updated.'); return;
  }
  data.hobbies.push({ id: Date.now(), ...record, start: record.start || localDate(), sessions: [], milestones: [] });
  save(); resetHobbyForm(); renderHobbies(); toast('Hobby path started.');
});
function resetHobbyForm() {
  editingHobbyId = null; isEditingHobby = false; $('#hobby-form').reset(); $('#hobby-start').value = localDate();
  $('#hobby-form-title').textContent = 'Start a hobby path'; $('#hobby-save').textContent = 'Save hobby'; $('#hobby-cancel-edit').hidden = true; $('#hobby-editing-status').textContent = '';
}
$('#hobby-cancel-edit').addEventListener('click', resetHobbyForm);
$('#hobby-session-date').value = localDate();
$('#hobby-session-form').addEventListener('submit', event => {
  event.preventDefault(); const hobby = data.hobbies.find(item => item.id === Number($('#hobby-session-select').value));
  if (!hobby) { toast('Add a hobby before logging a session.'); return; }
  hobby.sessions.push({ id: Date.now(), date: $('#hobby-session-date').value, minutes: Number($('#hobby-session-minutes').value), note: $('#hobby-session-note').value.trim() });
  save(); event.currentTarget.reset(); $('#hobby-session-date').value = localDate(); renderHobbies(); toast('Practice session saved.');
});
$('#hobby-milestone-form').addEventListener('submit', event => {
  event.preventDefault(); const hobby = data.hobbies.find(item => item.id === Number($('#hobby-milestone-hobby').value));
  if (!hobby) { toast('Add a hobby before setting a milestone.'); return; }
  hobby.milestones.push({ id: Date.now(), title: $('#hobby-milestone-title').value.trim(), done: false });
  save(); event.currentTarget.reset(); renderHobbies();
});
$('#hobby-project-form').addEventListener('submit', event => {
  event.preventDefault();
  const hobby = data.hobbies.find(item => item.id === Number($('#hobby-project-hobby').value));
  if (!hobby) { toast('Add a hobby before starting a project.'); return; }
  if (isEditingHobbyProject) {
    const source = data.hobbies.find(item => String(item.id) === String(editingHobbyProjectHobbyId));
    const project = source?.projects?.find(item => String(item.id) === String(editingHobbyProjectId));
    if (!source || !project) { resetHobbyProjectForm(); toast('That hobby project is no longer in the list.'); return; }
    Object.assign(project, { name: $('#hobby-project-title').value.trim(), target: $('#hobby-project-due').value, notes: $('#hobby-project-note').value.trim() });
    if (String(source.id) !== String(hobby.id)) { source.projects = source.projects.filter(item => String(item.id) !== String(project.id)); hobby.projects ||= []; hobby.projects.push(project); }
    save(); resetHobbyProjectForm(); renderHobbies(); toast('Hobby project updated. Checkpoint progress was kept.'); return;
  }
  hobby.projects ||= [];
  const firstCheckpoint = $('#hobby-project-first-step').value.trim();
  hobby.projects.push({ id: Date.now(), name: $('#hobby-project-title').value.trim(), target: $('#hobby-project-due').value, notes: $('#hobby-project-note').value.trim(), checkpoints: firstCheckpoint ? [{ id: Date.now() + 1, name: firstCheckpoint, done: false }] : [] });
  save(); event.currentTarget.reset(); renderHobbies(); toast('Hobby project started.');
});
function resetHobbyProjectForm() {
  editingHobbyProjectId = null; editingHobbyProjectHobbyId = null; isEditingHobbyProject = false; $('#hobby-project-form').reset();
  $('#hobby-project-first-step-label').hidden = false; $('#hobby-project-form-title').textContent = 'Longer projects';
  $('#hobby-project-save').textContent = 'Start project'; $('#hobby-project-cancel-edit').hidden = true; $('#hobby-project-editing-status').textContent = '';
}
$('#hobby-project-cancel-edit').addEventListener('click', resetHobbyProjectForm);
$('#hobby-template-form').addEventListener('submit', event => {
  event.preventDefault();
  const checkpoints = $('#hobby-template-checkpoints').value.split(/\r?\n/).map(value => value.trim()).filter(Boolean);
  if (!checkpoints.length) { toast('Add at least one checkpoint to the reusable plan.'); return; }
  if (checkpoints.length > 30) { toast('A reusable plan can have up to 30 checkpoints.'); return; }
  if (checkpoints.some(value => value.length > 120)) { toast('Keep each checkpoint to 120 characters or fewer.'); return; }
  const record = { name: $('#hobby-template-name').value.trim(), checkpoints };
  if (isEditingHobbyTemplate) { const current = data.hobbyProjectTemplates.find(item => String(item.id) === String(editingHobbyTemplateId)); if (!current) { resetHobbyTemplateForm(); toast('That reusable plan is no longer in the list.'); return; } Object.assign(current, record); save(); resetHobbyTemplateForm(); renderHobbies(); toast('Reusable hobby plan updated. Existing projects were left as they are.'); return; }
  data.hobbyProjectTemplates.push({ id: Date.now() + Math.random(), ...record });
  save(); resetHobbyTemplateForm(); renderHobbies(); toast('Reusable hobby plan saved.');
});
function resetHobbyTemplateForm() { editingHobbyTemplateId = null; isEditingHobbyTemplate = false; $('#hobby-template-form').reset(); $('#hobby-template-save').textContent = 'Save reusable plan'; $('#hobby-template-cancel-edit').hidden = true; $('#hobby-template-editing-status').textContent = ''; }
$('#hobby-template-cancel-edit').addEventListener('click', resetHobbyTemplateForm);
$('#hobby-plan-form').addEventListener('submit', event => {
  event.preventDefault();
  const hobby = data.hobbies.find(item => item.id === Number($('#hobby-plan-hobby').value));
  const template = data.hobbyProjectTemplates.find(item => item.id === Number($('#hobby-plan-template').value));
  if (!hobby || !template) { toast('Choose a hobby and a reusable plan.'); return; }
  hobby.projects ||= [];
  const id = Date.now();
  hobby.projects.push({ id, templateId: template.id, name: template.name, target: $('#hobby-plan-target').value, notes: $('#hobby-plan-note').value.trim(), checkpoints: (template.checkpoints || []).map((name,index) => ({ id: id + index + 1, name, done: false })) });
  save(); event.currentTarget.reset(); renderHobbies(); toast(`“${template.name}” added to ${hobby.name}.`);
});
document.addEventListener('submit', event => {
  const form = event.target.closest('[data-project-checkpoint-form]');
  if (!form) return;
  event.preventDefault();
  const hobby = data.hobbies.find(item => item.id === Number(form.dataset.projectHobby));
  const project = hobby?.projects?.find(item => item.id === Number(form.dataset.projectCheckpointForm));
  const name = form.elements.checkpoint.value.trim();
  if (!project || !name) return;
  project.checkpoints ||= []; project.checkpoints.push({ id: Date.now(), name, done: false });
  save(); renderHobbies(); toast('Checkpoint added.');
});
$('#recipe-form').addEventListener('submit', event => {
  event.preventDefault(); const source = $('#recipe-source').value.trim();
  if (source && !safeImageURL(source)) { toast('Recipe source must be a valid http or https link.'); return; }
  const substitutionLines = $('#recipe-substitutions').value.split(/\r?\n/).map(value => value.trim()).filter(Boolean), substitutions = [];
  for (const line of substitutionLines) { const split = line.indexOf('='); const ingredient = split >= 0 ? line.slice(0,split).trim() : '', substitute = split >= 0 ? line.slice(split + 1).trim() : ''; if (!ingredient || !substitute) { toast('Write each substitution as ingredient = alternative.'); return; } substitutions.push({ ingredient: ingredient.slice(0,120), substitute: substitute.slice(0,120) }); }
  const current = data.recipes.find(item => item.id === editingRecipeId), status = $('#recipe-status').value;
  const record = { id: current?.id || Date.now(), name: $('#recipe-name').value.trim(), source, ingredients: $('#recipe-ingredients').value.split(/\r?\n/).map(x => x.trim()).filter(Boolean).slice(0,80), substitutions: substitutions.slice(0,40), steps: $('#recipe-steps').value.trim(), personalNotes: $('#recipe-personal-notes').value.trim(), rating: Number($('#recipe-rating').value) || null, status, madeAt: status === 'made' ? (current?.madeAt || localDate()) : '' };
  if (current) Object.assign(current, record); else data.recipes.unshift(record);
  editingRecipeId = null; save(); event.currentTarget.reset(); $('#recipe-save').textContent = 'Save recipe'; $('#recipe-cancel').hidden = true; renderCookbook(); toast(current ? 'Recipe updated.' : 'Recipe saved.');
});
$('#recipe-cancel').addEventListener('click', () => { editingRecipeId = null; $('#recipe-form').reset(); $('#recipe-save').textContent = 'Save recipe'; $('#recipe-cancel').hidden = true; });
$('#recipe-filter').addEventListener('change', renderCookbook);
$('#meal-plan-form').addEventListener('submit', event => {
  event.preventDefault(); const recipe = data.recipes.find(item => item.id === Number($('#meal-plan-recipe').value));
  if ($('#meal-plan-date').value < localDate() || $('#meal-plan-date').value > $('#meal-plan-date').max) { toast('Choose a date in the coming week.'); return; }
  const record = { date: $('#meal-plan-date').value, kind: $('#meal-plan-kind').value, note: $('#meal-plan-note').value.trim() };
  if (isEditingMealPlan) {
    const current = data.mealPlan.find(item => String(item.id) === String(editingMealPlanId));
    if (!current) { resetMealPlanForm(); toast('That planned meal is no longer in the list.'); return; }
    if (!recipe && $('#meal-plan-recipe').value !== `__missing:${current.id}`) { toast('Choose a recipe from the cookbook.'); return; }
    Object.assign(current, record);
    if (recipe) Object.assign(current, { recipeId: recipe.id, recipeName: recipe.name, ingredients: [...(recipe.ingredients || [])], substitutions: structuredClone(recipe.substitutions || []) });
    save(); resetMealPlanForm(); renderCookbook(); toast('Planned meal updated.'); return;
  }
  if (!recipe) { toast('Add a recipe before planning a meal.'); return; }
  data.mealPlan.push({ id: Date.now(), ...record, recipeId: recipe.id, recipeName: recipe.name, ingredients: [...(recipe.ingredients || [])], substitutions: structuredClone(recipe.substitutions || []) });
  save(); resetMealPlanForm(); renderCookbook(); toast('Meal added to your week.');
});
function resetMealPlanForm() {
  editingMealPlanId = null; isEditingMealPlan = false; $('#meal-plan-form').reset();
  $$('#meal-plan-recipe option[data-meal-edit-recipe], #meal-plan-kind option[data-meal-edit-kind]').forEach(option => option.remove());
  $('#meal-plan-date').value = localDate(); setMealPlanDateBounds(); $('#meal-plan-save').textContent = 'Add to meal plan'; $('#meal-plan-cancel-edit').hidden = true; $('#meal-plan-editing-status').textContent = '';
}
$('#meal-plan-cancel-edit').addEventListener('click', resetMealPlanForm);
$('#document-form').addEventListener('submit', event => {
  event.preventDefault(); const record = { name: $('#document-name').value.trim(), kind: $('#document-kind').value, renewal: $('#document-renewal').value, note: $('#document-note').value.trim() };
  if (isEditingDocument) {
    const current = data.documents.find(item => String(item.id) === String(editingDocumentId));
    if (!current) { resetDocumentForm(); toast('That renewal reminder is no longer in the list.'); return; }
    Object.assign(current, record); save(); resetDocumentForm(); renderDocuments(); toast('Renewal reminder updated.'); return;
  }
  data.documents.push({ id: Date.now(), ...record });
  save(); resetDocumentForm(); renderDocuments(); toast('Renewal reminder saved.');
});
function resetDocumentForm() {
  editingDocumentId = null; isEditingDocument = false; $('#document-form').reset();
  $$('#document-kind option[data-document-edit-kind]').forEach(option => option.remove());
  $('#document-save').textContent = 'Save reminder'; $('#document-cancel-edit').hidden = true; $('#document-editing-status').textContent = '';
}
$('#document-cancel-edit').addEventListener('click', resetDocumentForm);
$('#collection-form').addEventListener('submit', event => {
  event.preventDefault(); const record = { title: $('#collection-title').value.trim(), category: $('#collection-category').value, note: $('#collection-note').value.trim() };
  if (isEditingCollection) { const current = data.collections.find(item => String(item.id) === String(editingCollectionId)); if (!current) { resetCollectionForm(); toast('That saved item is no longer in the collection.'); return; } Object.assign(current, record); save(); resetCollectionForm(); renderCollections(); toast('Saved item updated.'); return; }
  data.collections.unshift({ id: Date.now(), ...record, createdAt: localDate() }); save(); resetCollectionForm(); renderCollections();
});
function resetCollectionForm() { editingCollectionId = null; isEditingCollection = false; $('#collection-form').reset(); $$('#collection-category option[data-collection-edit-category]').forEach(option => option.remove()); $('#collection-save').textContent = 'Save to collection'; $('#collection-cancel-edit').hidden = true; $('#collection-editing-status').textContent = ''; }
$('#collection-cancel-edit').addEventListener('click', resetCollectionForm);
$('#collection-filter').addEventListener('change', renderCollections);
$('#notifications-enable').addEventListener('click', async () => {
  if (!('Notification' in window)) { toast('This browser does not support notifications.'); return; }
  const permission = await Notification.requestPermission();
  data.settings.notificationsEnabled = permission === 'granted'; save(); renderSettings();
  toast(permission === 'granted' ? 'Browser reminders enabled.' : 'Notification permission was not granted.');
});
$('#notifications-disable').addEventListener('click', () => { data.settings.notificationsEnabled = false; save(); renderSettings(); });
let deferredPwaInstall = null;
const pwaInstallStatus = $('#pwa-install-status'), pwaInstallButton = $('#pwa-install-button');
const isPwaInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
const supportsWebInstall = typeof Navigator !== 'undefined' && typeof Navigator.prototype.install === 'function';
if (isPwaInstalled()) pwaInstallStatus.textContent = 'Daymark is installed on this device.';
else if (supportsWebInstall) {
  pwaInstallButton.hidden = false;
  pwaInstallStatus.textContent = 'Install Daymark on this device for a focused window and offline access after the first successful load.';
}
window.addEventListener('beforeinstallprompt', event => {
  if (isPwaInstalled()) return;
  event.preventDefault(); deferredPwaInstall = event;
  if (!supportsWebInstall) pwaInstallButton.hidden = false;
  pwaInstallStatus.textContent = 'Install Daymark on this device for a focused window and offline access after the first successful load.';
});
pwaInstallButton.addEventListener('click', async () => {
  if (pwaInstallButton.getAttribute('aria-disabled') === 'true' || (!supportsWebInstall && !deferredPwaInstall)) return;
  pwaInstallButton.setAttribute('aria-disabled', 'true');
  try {
    if (supportsWebInstall) {
      await navigator.install();
      pwaInstallStatus.textContent = 'Daymark was installed or opened.';
      pwaInstallButton.hidden = true;
    } else {
      const promptEvent = deferredPwaInstall;
      deferredPwaInstall = null;
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      pwaInstallStatus.textContent = choice?.outcome === 'accepted' ? 'Daymark was installed.' : 'Installation was canceled.';
      if (!deferredPwaInstall) pwaInstallButton.hidden = true;
    }
  } catch (error) {
    pwaInstallStatus.textContent = error?.name === 'AbortError' ? 'Installation was canceled or could not complete.' : 'Installation could not start. Check the app manifest and browser support.';
    if (supportsWebInstall) pwaInstallButton.hidden = false;
    else if (!deferredPwaInstall) pwaInstallButton.hidden = true;
    if (error?.name !== 'AbortError') console.error(error);
  } finally { pwaInstallButton.removeAttribute('aria-disabled'); }
});
window.addEventListener('appinstalled', () => { deferredPwaInstall = null; pwaInstallButton.hidden = true; pwaInstallStatus.textContent = 'Daymark is installed on this device.'; });
$('#search-open').addEventListener('click', () => { $('#global-search-dialog').showModal(); renderSearch(); $('#global-search-input').focus(); });
$('#global-search-close').addEventListener('click', () => $('#global-search-dialog').close());
$('#global-search-input').addEventListener('input', renderSearch);
$('#global-search-dialog').addEventListener('click', event => { if (event.target === event.currentTarget) event.currentTarget.close(); });
$('#email-client-form').addEventListener('submit', event => {
  event.preventDefault();
  const clientId = $('#email-client-id').value.trim(), previous = data.settings.gmailClientId || '';
  if (!clientId) { $('#email-forget-client').click(); return; }
  if (!isValidGoogleOAuthClientId(clientId)) { $('#email-settings-status').textContent = 'Enter a Google OAuth web client ID ending in .apps.googleusercontent.com.'; $('#email-client-id').focus(); return; }
  data.settings.gmailClientId = clientId;
  if (!save()) { data.settings.gmailClientId = previous; renderSettings(); $('#email-settings-status').textContent = 'The client ID could not be saved. Free browser storage and try again.'; return; }
  if (previous !== clientId && (gmailBusy || gmailAccessToken)) disconnectGmail();
  renderSettings(); $('#email-settings-status').textContent = 'Google OAuth client ID saved in this browser. No client secret or access token is stored.';
  toast('Gmail client ID saved on this device.');
});
$('#email-forget-client').addEventListener('click', () => {
  if (!data.settings.gmailClientId) return;
  const previous = data.settings.gmailClientId;
  data.settings.gmailClientId = '';
  if (!save()) { data.settings.gmailClientId = previous; renderSettings(); $('#email-settings-status').textContent = 'The client ID could not be removed. Free browser storage and try again.'; return; }
  disconnectGmail();
  $('#email-client-id').value = '';
  renderSettings();
  $('#email-settings-status').textContent = 'Client ID removed from this device. For any remaining Google consent, remove Daymark from your Google Account third-party connections.';
});
$('#email-connect').addEventListener('click', connectGmail);
$('#email-connect-settings').addEventListener('click', connectGmail);
$('#email-disconnect').addEventListener('click', disconnectGmail);
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); if (!$('#global-search-dialog').open) $('#search-open').click(); }
});
$('#event-form').addEventListener('submit', event => {
  event.preventDefault();
  const record = { name: $('#event-name').value.trim(), date: $('#event-date').value, time: $('#event-time').value, repeat: $('#event-repeat').value, place: $('#event-place').value.trim(), people: $('#event-people').value.trim(), prep: $('#event-prep').value.trim(), reminder: $('#event-reminder').checked };
  if (isEditingEvent) {
    const current = data.calendar.find(item => String(item.id) === String(editingEventId));
    if (!current) { resetEventForm(); toast('That plan is no longer in the calendar.'); return; }
    Object.assign(current, record);
    const reminderPrefix = `${escapeHtml(current.id)}:`;
    for (const key of Object.keys(data.settings.notifiedEvents || {})) if (key.startsWith(reminderPrefix)) delete data.settings.notifiedEvents[key];
    save(); resetEventForm(); renderCalendar(); toast('Plan updated.'); return;
  }
  data.calendar.push({ id: Date.now(), ...record });
  save(); resetEventForm(); renderCalendar(); toast('Added to your plans.');
});
function resetEventForm() {
  editingEventId = null; isEditingEvent = false; $('#event-form').reset(); $('#event-date').value = localDate();
  $('#event-form-title').textContent = 'Add a plan or routine'; $('#event-save').textContent = '＋ Add to calendar'; $('#event-cancel-edit').hidden = true; $('#event-editing-status').textContent = '';
}
$('#event-cancel-edit').addEventListener('click', resetEventForm);
$('#review-form').addEventListener('submit', event => {
  event.preventDefault(); saveWeeklyReview(); renderReview(); toast(selectedReviewWeekStart === weekInfo().key ? 'Weekly review saved.' : 'Weekly review updated.');
});
$('#review-week-day').addEventListener('change', event => {
  saveWeeklyReview(); const currentWeek = weekInfo(), requested = event.target.value;
  selectedReviewWeekStart = requested && requested <= localDate() ? weekInfo(new Date(`${requested}T12:00:00`)).key : currentWeek.key;
  followsCurrentReviewWeek = selectedReviewWeekStart === currentWeek.key;
  renderReview();
});
function isBackupRecord(value) { return Boolean(value && typeof value === 'object' && !Array.isArray(value)); }
function validateBackup(backup) {
  if (!isBackupRecord(backup) || backup.app !== 'Daymark' || backup.version !== 1 || !isBackupRecord(backup.data) || !Array.isArray(backup.notes)) throw new Error('This is not a supported Daymark backup.');
  const coreArrays = ['tasks', 'goals', 'vision', 'life', 'calendar'];
  if (coreArrays.some(key => !Array.isArray(backup.data[key]))) throw new Error('This backup is missing a required Daymark section.');
  for (const [key, seedValue] of Object.entries(seed)) {
    if (!Array.isArray(seedValue)) continue;
    if (backup.data[key] !== undefined && (!Array.isArray(backup.data[key]) || backup.data[key].some(item => !isBackupRecord(item)))) throw new Error(`The ${key} section in this backup is damaged.`);
  }
  if (backup.data.inventory?.some(item => item.density !== undefined && item.density !== null && (!Number.isFinite(Number(item.density)) || Number(item.density) < 0.01 || Number(item.density) > 20))) throw new Error('Ingredient density values in this backup must be between 0.01 and 20 g/ml.');
  for (const key of ['reviews', 'dailyReviews']) if (backup.data[key] !== undefined && !isBackupRecord(backup.data[key])) throw new Error(`The ${key} section in this backup is damaged.`);
  if (!isBackupRecord(backup.data.finance) || !Array.isArray(backup.data.finance.transactions)) throw new Error('The Finance section in this backup is damaged.');
  for (const key of ['transactions', 'bills', 'savings']) if (backup.data.finance[key] !== undefined && (!Array.isArray(backup.data.finance[key]) || backup.data.finance[key].some(item => !isBackupRecord(item)))) throw new Error(`The Finance ${key} list in this backup is damaged.`);
  for (const key of ['budgets', 'categoryBudgets', 'paidBills']) if (backup.data.finance[key] !== undefined && !isBackupRecord(backup.data.finance[key])) throw new Error(`The Finance ${key} data in this backup is damaged.`);
  if (backup.data.settings !== undefined) {
    if (!isBackupRecord(backup.data.settings)) throw new Error('The Settings section in this backup is damaged.');
    const allowedWidgets = ['tasks', 'goals', 'email', 'focus', 'reminder'];
    for (const key of ['dashboardHidden', 'dashboardOrder']) if (backup.data.settings[key] !== undefined && (!Array.isArray(backup.data.settings[key]) || backup.data.settings[key].some(widget => typeof widget !== 'string' || !allowedWidgets.includes(widget)))) throw new Error(`The Settings ${key} list in this backup is damaged.`);
    if (backup.data.settings.gmailClientId !== undefined && backup.data.settings.gmailClientId !== '' && !isValidGoogleOAuthClientId(backup.data.settings.gmailClientId)) throw new Error('The Gmail OAuth client ID in this backup is damaged.');
    if (backup.data.settings.notificationsEnabled !== undefined && typeof backup.data.settings.notificationsEnabled !== 'boolean') throw new Error('The reminder setting in this backup is damaged.');
    if (backup.data.settings.notifiedEvents !== undefined && !isBackupRecord(backup.data.settings.notifiedEvents)) throw new Error('The reminder history in this backup is damaged.');
  }
  if (backup.data.finance.currency !== undefined && !['INR', 'USD', 'EUR', 'GBP'].includes(backup.data.finance.currency)) throw new Error('The Finance currency in this backup is unsupported.');
  if (backup.notes.some(note => !isBackupRecord(note) || (typeof note.id !== 'string' && typeof note.id !== 'number') || typeof note.title !== 'string' || typeof note.body !== 'string' || (note.tags !== undefined && (!Array.isArray(note.tags) || note.tags.some(tag => typeof tag !== 'string'))))) throw new Error('The Notes section in this backup is damaged.');
}
const ENCRYPTED_BACKUP_APP = 'DaymarkEncryptedBackup';
const BACKUP_KDF_ITERATIONS = 600000;
const SUPPORTED_BACKUP_KDF_ITERATIONS = [310000, BACKUP_KDF_ITERATIONS];
const MAX_BACKUP_FILE_BYTES = 25 * 1024 * 1024;
const MAX_ENCRYPTED_PAYLOAD_BYTES = 18 * 1024 * 1024;
function backupPayload() {
  const currentTheme = document.documentElement.dataset.theme;
  const theme = ['dark', 'light', 'photo'].includes(currentTheme) ? currentTheme : 'dark';
  return { app: 'Daymark', version: 1, exportedAt: new Date().toISOString(), data, notes, theme };
}
function downloadJSONFile(value, filename) {
  const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })); link.download = filename; link.click(); window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function downloadBackup() {
  downloadJSONFile(backupPayload(), `daymark-backup-${new Date().toISOString().slice(0, 10)}.json`);
  toast('Regular backup downloaded. Keep it somewhere private.');
}
function bytesToBase64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
}
function base64ToBytes(value, maxBytes = MAX_BACKUP_FILE_BYTES) {
  if (typeof value !== 'string' || value.length > Math.ceil(maxBytes / 3) * 4 + 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw new Error('This encrypted backup is damaged or too large.');
  let binary;
  try { binary = atob(value); } catch { throw new Error('This encrypted backup is damaged.'); }
  if (!binary.length || binary.length > maxBytes) throw new Error('This encrypted backup is damaged or too large.');
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}
async function deriveBackupKey(passphrase, salt, usage, iterations = BACKUP_KDF_ITERATIONS) {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) throw new Error('Encrypted backups require a secure browser context such as HTTPS or localhost.');
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
}
async function encryptBackup(payload, passphrase) {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) throw new Error('Encrypted backups require a secure browser context such as HTTPS or localhost.');
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  if (plaintext.byteLength > MAX_ENCRYPTED_PAYLOAD_BYTES) throw new Error('This backup is larger than the 18 MB encrypted-data limit. Use the regular backup instead.');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(passphrase, salt, 'encrypt');
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return { app: ENCRYPTED_BACKUP_APP, version: 1, cipher: 'AES-GCM-256', kdf: 'PBKDF2-SHA-256', iterations: BACKUP_KDF_ITERATIONS, salt: bytesToBase64(salt), iv: bytesToBase64(iv), ciphertext: bytesToBase64(new Uint8Array(ciphertext)) };
}
async function decryptBackup(envelope, passphrase) {
  if (!isBackupRecord(envelope) || envelope.app !== ENCRYPTED_BACKUP_APP || envelope.version !== 1 || envelope.cipher !== 'AES-GCM-256' || envelope.kdf !== 'PBKDF2-SHA-256' || !SUPPORTED_BACKUP_KDF_ITERATIONS.includes(envelope.iterations)) throw new Error('This is not a supported encrypted Daymark backup.');
  const salt = base64ToBytes(envelope.salt, 16), iv = base64ToBytes(envelope.iv, 12), ciphertext = base64ToBytes(envelope.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 17) throw new Error('This encrypted backup is damaged.');
  const key = await deriveBackupKey(passphrase, salt, 'decrypt', envelope.iterations);
  try {
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plaintext));
  } catch { throw new Error('Could not decrypt this backup. Check the passphrase and try again.'); }
}
$('#storage-warning-backup').addEventListener('click', downloadBackup);
$('#encrypted-backup-form').addEventListener('submit', async event => {
  event.preventDefault();
  const passphrase = $('#encrypted-backup-passphrase').value.normalize('NFC'), confirmation = $('#encrypted-backup-confirm').value.normalize('NFC'), status = $('#encrypted-backup-status');
  if (Array.from(passphrase).length < 12) { status.textContent = 'Choose a passphrase with at least 12 characters.'; return; }
  if (passphrase !== confirmation) { status.textContent = 'The passphrases do not match. Check both fields.'; return; }
  const button = $('#backup-export-encrypted'); button.disabled = true; status.textContent = 'Encrypting your backup…';
  try {
    const encrypted = await encryptBackup(backupPayload(), passphrase);
    downloadJSONFile(encrypted, `daymark-encrypted-backup-${new Date().toISOString().slice(0, 10)}.json`);
    status.textContent = 'Encrypted backup downloaded. Keep the passphrase somewhere safe; Daymark cannot recover it.';
    toast('Encrypted backup downloaded.');
  } catch (error) { status.textContent = error.message || 'Could not encrypt this backup.'; }
  finally { $('#encrypted-backup-passphrase').value = ''; $('#encrypted-backup-confirm').value = ''; button.disabled = false; }
});
$('#backup-file').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    if (file.size > MAX_BACKUP_FILE_BYTES) throw new Error('Backup files must be 25 MB or smaller.');
    const parsed = JSON.parse(await file.text());
    const recoveryOpen = $('#data-recovery-dialog').open;
    const passphrase = recoveryOpen ? $('#data-recovery-passphrase').value : $('#backup-passphrase').value;
    const backup = parsed?.app === ENCRYPTED_BACKUP_APP ? await decryptBackup(parsed, passphrase) : parsed;
    validateBackup(backup);
    if (!confirm('Restore this backup? It will replace the Daymark data currently saved in this browser.')) return;
    const previous = [KEY, NOTES_KEY, THEME_KEY].map(key => localStorage.getItem(key));
    const restoredData = { ...structuredClone(seed), ...backup.data, finance: { ...seed.finance, ...(backup.data.finance || {}) }, settings: { ...seed.settings, ...(backup.data.settings || {}) } };
    const restoredTheme = ['dark', 'light', 'photo'].includes(backup.theme) ? backup.theme : 'dark';
    try {
      localStorage.setItem(KEY, JSON.stringify(restoredData));
      localStorage.setItem(NOTES_KEY, JSON.stringify(backup.notes));
      localStorage.setItem(THEME_KEY, restoredTheme);
    } catch (error) {
      try { [KEY, NOTES_KEY, THEME_KEY].forEach((key, index) => previous[index] === null ? localStorage.removeItem(key) : localStorage.setItem(key, previous[index])); }
      catch { throw new Error('Restore could not finish, and the previous browser data could not be fully recovered. Keep the backup file and reload before trying again.'); }
      throw new Error('Restore did not fit in this browser’s storage. Your previous data was restored; keep the backup file and free some browser storage before retrying.');
    }
    location.reload();
  } catch (error) { toast(error.message || 'Could not read that backup file.'); }
  finally { event.target.value = ''; $('#backup-passphrase').value = ''; $('#data-recovery-passphrase').value = ''; }
});
document.addEventListener('change', event => {
  if (event.target.matches('[data-task]')) { const task = data.tasks.find(item => item.id === Number(event.target.dataset.task)); if (task) task.done = event.target.checked; save(); renderTasks(); }
  if (event.target.matches('[data-errand-done]')) { const errand = data.errands.find(item => item.id === Number(event.target.dataset.errandDone)); if (errand) { errand.done = event.target.checked; errand.doneAt = errand.done ? localDate() : ''; } save(); renderErrands(); }
  if (event.target.matches('[data-project-checkpoint-done]')) { const [hobbyId, projectId, checkpointId] = event.target.dataset.projectCheckpointDone.split(':').map(Number); const hobby = data.hobbies.find(item => item.id === hobbyId), project = hobby?.projects?.find(item => item.id === projectId), checkpoint = project?.checkpoints?.find(item => item.id === checkpointId); if (checkpoint) checkpoint.done = event.target.checked; save(); renderHobbies(); }
  if (event.target.matches('[data-goal]')) { const goal = data.goals.find(item => item.id === Number(event.target.dataset.goal)); if (goal) { goal.done = event.target.checked; if (goal.done) goal.completedAt = localDate(); else delete goal.completedAt; } save(); renderGoals(); renderDailySummary(); }
  if (event.target.matches('[data-life]')) { const item = data.life.find(row => row.id === Number(event.target.dataset.life)); if (item) item.done = event.target.checked; save(); renderLife(); }
  if (event.target.matches('[data-bill-paid]')) { const month = $('#finance-month').value, billId = event.target.dataset.billPaid, key = `${month}:${billId}`; data.finance.paidBills ||= {}; if (event.target.checked) data.finance.paidBills[key] = true; else if (data.finance.transactions.some(item => String(item.recurringBillId) === String(billId) && item.billMonth === month)) { data.finance.paidBills[key] = true; toast('Delete or move the recorded payment before clearing this paid mark.'); } else delete data.finance.paidBills[key]; save(); renderFinance(); }
  if (event.target.matches('[data-routine-done]')) { const routine = data.homeRoutines.find(item => item.id === Number(event.target.dataset.routineDone)); if (routine) routine.lastDone = event.target.checked ? localDate() : ''; save(); renderHomeManagement(); }
  if (event.target.matches('[data-maintenance-done]')) {
    const item = data.homeMaintenance.find(row => row.id === Number(event.target.dataset.maintenanceDone));
    if (item) {
      item.completionHistory = Array.isArray(item.completionHistory) ? item.completionHistory.filter(row => row && /^\d{4}-\d{2}-\d{2}$/.test(row.date || '')) : [];
      if (event.target.checked) {
        const completedAt = localDate(), note = event.target.closest('.inventory-row')?.querySelector('[data-maintenance-service-note]')?.value.trim() || '';
        item.completionHistory.push({ date: completedAt, note }); item.lastCompletedAt = completedAt;
        if (item.cadence) { item.due = nextMaintenanceDate(item.due || completedAt, item.cadence, completedAt, item.intervalCount, item.intervalUnit); item.done = false; item.doneAt = ''; }
        else { item.done = true; item.doneAt = completedAt; }
      } else {
        const undoneAt = item.doneAt;
        if (undoneAt) { const index = item.completionHistory.map(row => row.date).lastIndexOf(undoneAt); if (index >= 0) item.completionHistory.splice(index, 1); }
        item.done = false; item.doneAt = ''; item.lastCompletedAt = '';
      }
    }
    save(); renderHomeManagement();
  }
  if (event.target.matches('[data-milestone]')) { const [hobbyId,milestoneId] = event.target.dataset.milestone.split(':').map(Number); const hobby = data.hobbies.find(item => item.id === hobbyId), milestone = hobby?.milestones.find(item => item.id === milestoneId); if (milestone) milestone.done = event.target.checked; save(); renderHobbies(); }
  if (event.target.matches('[data-dashboard-widget]')) { const key = event.target.dataset.dashboardWidget; data.settings.dashboardHidden = data.settings.dashboardHidden.filter(item => item !== key); if (!event.target.checked) data.settings.dashboardHidden.push(key); save(); renderSettings(); }
});
$('#task-form').addEventListener('submit', event => {
  event.preventDefault(); const input = $('#task-input'); if (!input.value.trim()) return;
  if (isEditingTask) {
    const task = data.tasks.find(item => String(item.id) === String(editingTaskId));
    if (!task) { resetTaskForm(); toast('That task is no longer in the list.'); return; }
    task.text = input.value.trim(); task.category = $('#task-category').value; task.dueDate = $('#task-due-date').value;
    save(); resetTaskForm(); renderTasks(); toast('Task updated.'); return;
  }
  addTask(input.value, $('#task-category').value, $('#task-due-date').value); input.value = ''; $('#task-due-date').value = ''; toast('Task added. You’ve got this.');
});
function resetTaskForm() {
  editingTaskId = null; isEditingTask = false; $('#task-form').reset();
  $$(`#task-category option[data-task-edit-category]`).forEach(option => option.remove());
  $('#task-save').textContent = '＋ Add task'; $('#task-cancel-edit').hidden = true; $('#task-editing-status').textContent = '';
}
$('#task-cancel-edit').addEventListener('click', resetTaskForm);
let recoveryCopyDownloaded = false;
const recoveryDialog = $('#data-recovery-dialog');
if ((dataRecoveryMode || notesRecoveryMode) && recoveryDialog?.showModal) recoveryDialog.showModal();
recoveryDialog?.addEventListener('cancel', event => event.preventDefault());
$('#data-recovery-download').addEventListener('click', () => {
  if (!dataRecoveryMode && !notesRecoveryMode) return;
  const recoveryCopy = { app: 'Daymark recovery copy', exportedAt: new Date().toISOString(), dashboardRaw: dataRecoveryRaw, notesRaw: notesRecoveryRaw };
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(recoveryCopy, null, 2)], { type: 'application/json' }));
  link.download = `daymark-recovery-${localDate()}.json`; link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  recoveryCopyDownloaded = true; $('#data-recovery-reset').disabled = false;
  $('#data-recovery-status').textContent = 'A copy has been downloaded. You can now restore a valid backup or start fresh.';
});
$('#data-recovery-reset').addEventListener('click', () => {
  if ((!dataRecoveryMode && !notesRecoveryMode) || !recoveryCopyDownloaded) return;
  if (!confirm('Start fresh? This removes only the unreadable Daymark data key(s) after the recovery copy has been downloaded.')) return;
  try { if (dataRecoveryMode) localStorage.removeItem(KEY); if (notesRecoveryMode) localStorage.removeItem(NOTES_KEY); dataRecoveryMode = false; notesRecoveryMode = false; location.reload(); }
  catch { $('#data-recovery-status').textContent = 'The saved data could not be cleared. Your downloaded recovery copy is safe; close this page and check this browser’s storage settings.'; }
});
window.addEventListener('hashchange', () => navigate(location.hash.slice(1) || 'home'));
if (location.hash) navigate(location.hash.slice(1));
document.addEventListener('change', async event => {
  const input = event.target.closest('[data-home-attachment-upload]');
  if (!input || !input.files?.length) return;
  const file = input.files[0], assetId = input.dataset.homeAttachmentUpload, asset = data.homeAssets.find(item => String(item.id) === assetId), feedback = input.closest('article')?.querySelector('[data-home-attachments]');
  input.value = '';
  if (!asset) { if (feedback) feedback.textContent = 'Save the asset before attaching a file.'; return; }
  if (!HOME_ATTACHMENT_TYPES.has(file.type) || !file.size || file.size > HOME_ATTACHMENT_LIMIT) { if (feedback) feedback.textContent = 'Choose a non-empty PDF, JPG, PNG, or WebP file no larger than 10 MB.'; return; }
  try {
    const files = await homeAttachmentRequest('readonly', store => store.getAll());
    const assetFiles = files.filter(row => String(row.assetId) === assetId), total = files.reduce((sum, row) => sum + Number(row.size || 0), 0);
    if (!data.homeAssets.some(row => String(row.id) === assetId)) throw new Error('This home asset was removed before the file could be saved.');
    if (assetFiles.length >= 10) throw new Error('This asset already has 10 attachments. Remove one before adding another.');
    if (total + file.size > HOME_ATTACHMENT_TOTAL_LIMIT) throw new Error('Local warranty files are limited to 50 MB total. Remove a file before adding another.');
    const id = globalThis.crypto?.randomUUID?.() || `file-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await homeAttachmentRequest('readwrite', store => store.put({ id, assetId, name: file.name.slice(0, 180), type: file.type, size: file.size, addedAt: Date.now(), addedAtDate: localDate(), blob: file }));
    renderHomeAttachments(); toast('File saved in this browser.');
  } catch (error) { if (feedback) feedback.textContent = `Could not save this file: ${error.message}`; }
});
document.addEventListener('click', async event => {
  const download = event.target.closest('[data-home-attachment-download]');
  const remove = event.target.closest('[data-home-attachment-delete]');
  const button = download || remove;
  if (!button) return;
  const id = button.dataset.homeAttachmentDownload || button.dataset.homeAttachmentDelete;
  try {
    const file = await homeAttachmentRequest('readonly', store => store.get(id));
    if (!file?.blob) throw new Error('That attachment is no longer available.');
    if (download) {
      const url = URL.createObjectURL(file.blob), link = document.createElement('a');
      link.href = url; link.download = file.name; link.rel = 'noopener'; document.body.append(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else if (confirm(`Remove “${file.name}” from this browser?`)) {
      await homeAttachmentRequest('readwrite', store => store.delete(file.id)); renderHomeAttachments(); toast('Attachment removed.');
    }
  } catch (error) { toast(`Could not access that local file: ${error.message}`); }
});
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}), { once: true });
}
