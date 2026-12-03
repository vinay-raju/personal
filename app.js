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
  focus: ''
};
let data;
try { data = { ...seed, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { data = structuredClone(seed); }
let taskFilter = 'all';
let lifeFilter = 'Movies';
const notes = ['You are allowed to take things one day at a time.', 'Rest is part of the plan.', 'You can begin again at any moment.', 'Small steps count. You count.'];

function save() { localStorage.setItem(KEY, JSON.stringify(data)); }
function toast(message) {
  const node = $('#toast'); node.textContent = message; node.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('show'), 2300);
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function renderTasks() {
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
    return `<article class="panel period-card"><div class="period-title"><span class="period-icon">${icons[period]}</span><div><h3>${period}</h3><p>${period === 'Daily' ? 'A little intention for today' : `Keep moving at your own pace`}</p></div></div>${items.length ? `<div class="progress-track"><div class="progress-fill" style="width:${percent}%"></div></div>${items.map(goal => `<div class="period-goal"><input class="task-check" type="checkbox" data-goal="${goal.id}" ${goal.done ? 'checked' : ''} aria-label="Complete ${escapeHtml(goal.text)}"><span class="goal-text ${goal.done ? 'completed' : ''}">${escapeHtml(goal.text)}</span><button class="goal-meter" data-remove-goal="${goal.id}" title="Remove goal">×</button></div>`).join('')}` : `<div class="empty-state">No ${period.toLowerCase()} goals yet. Add one when you're ready.</div>`}</article>`;
  };
  $('#goal-periods').innerHTML = periods.map(goalHtml).join('');
  const preview = [...data.goals].slice(0, 3);
  $('#goal-preview').innerHTML = preview.length ? preview.map(g => {
    const items = goalItems(g.period), pct = Math.round(items.filter(item => item.done).length / items.length * 100);
    return `<div class="goal-item"><div class="goal-line"><span>${escapeHtml(g.text)}</span><span>${pct}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div></div>`;
  }).join('') : '<div class="empty-state">Add a goal to get started.</div>';
}
function renderVision() {
  $('#vision-grid').innerHTML = data.vision.length ? data.vision.map(item => `<article class="vision-card">${item.image ? `<img src="${escapeHtml(item.image)}" alt="Vision board inspiration" onerror="this.style.display='none'">` : '<span class="vision-spark">✳</span>'}<button class="vision-delete" data-delete-vision="${item.id}" aria-label="Remove note">×</button><p>${escapeHtml(item.text)}</p><small>${escapeHtml(item.tag || 'A LITTLE INSPIRATION')}</small></article>`).join('') : '<div class="life-empty">Your board is waiting for a little inspiration.</div>';
}
function renderLife() {
  const items = data.life.filter(item => item.kind === lifeFilter);
  $('#life-list').innerHTML = items.length ? items.map(item => `<div class="life-item ${item.done ? 'done' : ''}"><input class="task-check" type="checkbox" data-life="${item.id}" ${item.done ? 'checked' : ''} aria-label="Mark ${escapeHtml(item.text)} complete"><span class="life-name">${escapeHtml(item.text)}</span><button class="delete-task" data-delete-life="${item.id}" aria-label="Remove from list">×</button></div>`).join('') : '<div class="life-empty">Nothing on your list yet. Add a book, a film, or something new to try.</div>';
}
function render() { renderTasks(); renderGoals(); renderVision(); renderLife(); }
function navigate(view) {
  const target = document.getElementById(`view-${view}`); if (!target) return;
  $$('.view').forEach(section => section.classList.toggle('active-view', section === target));
  $$('.nav-link').forEach(link => link.classList.toggle('active', link.dataset.view === view));
  const label = { home: 'OVERVIEW', tasks: 'MY TASKS', goals: 'GOALS', inspiration: 'INSPIRATION', life: 'LIFE LIST' }[view];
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
  data.vision.unshift({ id: Date.now(), text: text.trim(), image: image?.trim() || '', tag: 'A LITTLE INSPIRATION' }); save(); renderVision();
}
function addLife() {
  const text = prompt(`Add something to your ${lifeFilter.toLowerCase()} list:`); if (!text?.trim()) return;
  data.life.push({ id: Date.now(), kind: lifeFilter, text: text.trim(), done: false }); save(); renderLife();
}
$('#today-date').textContent = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
$('#focus-input').value = data.focus;
render();

document.addEventListener('click', event => {
  const nav = event.target.closest('[data-view]');
  if (nav) { event.preventDefault(); navigate(nav.dataset.view); }
  const filter = event.target.closest('[data-filter]');
  if (filter) { taskFilter = filter.dataset.filter; $$('.filter-chip').forEach(chip => chip.classList.toggle('selected', chip === filter)); renderTasks(); }
  const tab = event.target.closest('[data-list]');
  if (tab) { lifeFilter = tab.dataset.list; $$('.life-tab').forEach(button => button.classList.toggle('selected', button === tab)); renderLife(); }
  const delTask = event.target.closest('[data-delete-task]');
  if (delTask) { data.tasks = data.tasks.filter(task => task.id !== Number(delTask.dataset.deleteTask)); save(); renderTasks(); }
  const delGoal = event.target.closest('[data-remove-goal]');
  if (delGoal) { data.goals = data.goals.filter(goal => goal.id !== Number(delGoal.dataset.removeGoal)); save(); renderGoals(); }
  const delVision = event.target.closest('[data-delete-vision]');
  if (delVision) { data.vision = data.vision.filter(item => item.id !== Number(delVision.dataset.deleteVision)); save(); renderVision(); }
  const delLife = event.target.closest('[data-delete-life]');
  if (delLife) { data.life = data.life.filter(item => item.id !== Number(delLife.dataset.deleteLife)); save(); renderLife(); }
  if (event.target.closest('#quick-add') || event.target.closest('#task-plus')) { navigate('tasks'); $('#task-input').focus(); }
  if (event.target.closest('#goal-add')) addGoal();
  if (event.target.closest('#vision-add')) addVision();
  if (event.target.closest('#list-add')) addLife();
  const toastButton = event.target.closest('[data-toast]'); if (toastButton) toast(toastButton.dataset.toast);
  if (event.target.closest('#shuffle-note')) $('#daily-note').textContent = notes[Math.floor(Math.random() * notes.length)];
  if (event.target.closest('#save-focus')) { data.focus = $('#focus-input').value.trim(); save(); toast(data.focus ? 'Your focus is saved.' : 'Focus cleared. Take the day as it comes.'); }
});
document.addEventListener('change', event => {
  if (event.target.matches('[data-task]')) { const task = data.tasks.find(item => item.id === Number(event.target.dataset.task)); if (task) task.done = event.target.checked; save(); renderTasks(); }
  if (event.target.matches('[data-goal]')) { const goal = data.goals.find(item => item.id === Number(event.target.dataset.goal)); if (goal) goal.done = event.target.checked; save(); renderGoals(); }
  if (event.target.matches('[data-life]')) { const item = data.life.find(row => row.id === Number(event.target.dataset.life)); if (item) item.done = event.target.checked; save(); renderLife(); }
});
$('#task-form').addEventListener('submit', event => {
  event.preventDefault(); const input = $('#task-input'); if (!input.value.trim()) return;
  addTask(input.value, $('#task-category').value); input.value = ''; toast('Task added. You’ve got this.');
});
window.addEventListener('hashchange', () => navigate(location.hash.slice(1) || 'home'));
if (location.hash) navigate(location.hash.slice(1));
