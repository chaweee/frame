import { createClient } from '@supabase/supabase-js';

const supabase = createClient('https://guvsppqfbvoyohapfjtt.supabase.co', 'sb_publishable_r7tOF6Gej2OfCV0KFBMnGg_f8xFKsKb');
const STORAGE_KEY = 'frame-workspace-v1';
const themeToggle = document.querySelector('#theme-toggle');
let theme = 'light';
try { theme = localStorage.getItem('frame-theme') || 'light'; } catch (error) { console.warn('Could not load theme', error); }
function applyTheme() {
  document.documentElement.dataset.theme = theme;
  const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  themeToggle.textContent = theme === 'dark' ? '☀' : '☾';
  themeToggle.setAttribute('aria-label', label);
  themeToggle.title = label;
}
themeToggle.addEventListener('click', () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('frame-theme', theme); } catch (error) { console.warn('Could not save theme', error); }
  applyTheme();
});
applyTheme();
let data = { projects: [], tasks: [] };
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && Array.isArray(saved.projects) && Array.isArray(saved.tasks)) data = saved;
} catch (error) { console.warn('Could not load workspace', error); }
const $ = selector => document.querySelector(selector);
const money = value => '₱' + Number(value || 0).toLocaleString('en-PH', { maximumFractionDigits: 2 });
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const formatDate = date => date ? new Date(date + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : 'No date';
let currentUser = null;
let saveQueue = Promise.resolve();
let projectLimit = 5;
let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let calendarSelected = today();
function renderCalendar() {
  const events = [...data.projects.map(p => ({ date: p.date, name: p.name, detail: `Project · ${p.client}`, status: p.status })), ...data.tasks.filter(t => t.kind === 'shoot').map(s => ({ date: s.date, name: s.text, detail: s.type, status: s.done ? 'Done' : 'Scheduled' }))];
  const year = calendarMonth.getFullYear(), month = calendarMonth.getMonth();
  $('#calendar-month').textContent = calendarMonth.toLocaleDateString('en-PH', { month: 'long', year: 'numeric' });
  const firstDay = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const counts = new Map();
  for (const event of events) counts.set(event.date, (counts.get(event.date) || 0) + 1);
  const blanks = '<span class="calendar-blank" aria-hidden="true"></span>'.repeat(firstDay);
  $('#calendar-grid').innerHTML = blanks + Array.from({ length: days }, (_, i) => {
    const day = i + 1, date = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`, count = counts.get(date) || 0;
    return `<button type="button" class="calendar-day ${date === calendarSelected ? 'selected' : ''} ${date === today() ? 'is-today' : ''}" data-calendar-date="${date}" aria-label="${formatDate(date)}, ${count} event${count === 1 ? '' : 's'}" aria-pressed="${date === calendarSelected}"><span>${day}</span>${count ? `<span class="calendar-count">${count} <span class="calendar-count-label">event${count === 1 ? '' : 's'}</span></span>` : ''}</button>`;
  }).join('');
  const selectedEvents = events.filter(event => event.date === calendarSelected);
  $('#calendar-selected-title').textContent = formatDate(calendarSelected);
  $('#calendar-events').innerHTML = selectedEvents.length ? selectedEvents.map(event => `<div class="calendar-event"><div><strong>${escapeHTML(event.name)}</strong><span>${escapeHTML(event.detail)}</span></div><span class="tag">${escapeHTML(event.status)}</span></div>`).join('') : '<p class="calendar-empty">No events scheduled for this day.</p>';
}
function save() {
  render();
  if (!currentUser) return;
  const snapshot = { user_id: currentUser.id, projects: structuredClone(data.projects), tasks: structuredClone(data.tasks), updated_at: new Date().toISOString() };
  $('#sync-status').textContent = 'Saving…';
  saveQueue = saveQueue.then(async () => {
    const { error } = await supabase.from('workspaces').upsert(snapshot);
    if (error) { $('#sync-status').textContent = 'Not synced'; alert('Hindi na-sync ang changes: ' + error.message); }
    else $('#sync-status').textContent = 'Synced ✓';
  }).catch(error => { $('#sync-status').textContent = 'Not synced'; console.error(error); });
}
function render() {
  renderCalendar();
  const projects = [...data.projects].sort((a,b) => a.date.localeCompare(b.date));
  const filter = $('#project-filter').value;
  const filteredProjects = projects.filter(p => {
    const finished = p.status === 'Delivered' || p.date < today();
    return filter === 'all' || (filter === 'finished' ? finished : !finished);
  });
  const visibleProjects = filteredProjects.slice(0, projectLimit);
  const balance = projects.reduce((sum,p) => sum + Math.max(0, Number(p.fee)-Number(p.paid)), 0);
  const tasks = data.tasks.filter(t => t.kind !== 'shoot');
  const shoots = data.tasks.filter(t => t.kind === 'shoot').sort((a, b) => a.date.localeCompare(b.date));
  const remaining = tasks.filter(t => !t.done).length;
  $('#stat-projects').textContent = projects.length;
  $('#nav-count').textContent = projects.length;
  $('#project-count').textContent = `${projects.length} PROJECT${projects.length === 1 ? '' : 'S'}`;
  $('#stat-upcoming').textContent = projects.filter(p => p.date >= today() && p.status !== 'Delivered').length;
  $('#stat-tasks').textContent = remaining;
  $('#stat-balance').textContent = money(balance);
  $('#payment-total').textContent = money(balance);
  $('#payment-list').innerHTML = projects.length ? projects.map(p => `<article class="payment-row"><div><div class="project-name">${escapeHTML(p.name)}</div><div class="project-meta">${escapeHTML(p.client)} · ${formatDate(p.date)}</div></div><div class="payment-numbers"><span>Total <strong>${money(p.fee)}</strong></span><span>Paid <strong>${money(p.paid)}</strong></span><span>Balance <strong>${money(Math.max(0, p.fee - p.paid))}</strong></span></div><button class="button button-outline" data-payment="${escapeHTML(p.id)}">Edit payment</button></article>`).join('') : '<div class="empty"><span class="empty-icon">₱</span>No payments yet.<br>Add a project to start tracking payments.</div>';
  $('#project-list').innerHTML = visibleProjects.length ? visibleProjects.map(p => `<article class="project-item"><div class="project-line"><div><div class="project-name">${escapeHTML(p.name)}</div><div class="project-meta">${escapeHTML(p.client)} · ${escapeHTML(p.type)}<br>◷ &nbsp;${formatDate(p.date)}${p.notes ? ' · ' + escapeHTML(p.notes) : ''}</div></div><span class="tag">${escapeHTML(p.status)}</span></div><div class="project-money">${money(p.fee)} total &nbsp;·&nbsp; ${money(p.paid)} paid &nbsp;·&nbsp; <strong>${money(Math.max(0, p.fee-p.paid))} balance</strong></div><div class="project-actions"><button data-edit="${escapeHTML(p.id)}">Edit project / payment</button><button data-delete-project="${escapeHTML(p.id)}">Delete</button></div></article>`).join('') : '<div class="empty"><span class="empty-icon">▣</span>No projects in this view.</div>';
  $('#show-more-projects').hidden = visibleProjects.length >= filteredProjects.length;
  $('#task-list').innerHTML = tasks.length ? tasks.map(t => `<div class="task-item ${t.done ? 'done' : ''}"><input type="checkbox" id="task-${escapeHTML(t.id)}" data-toggle="${escapeHTML(t.id)}" ${t.done ? 'checked' : ''}><label for="task-${escapeHTML(t.id)}">${escapeHTML(t.text)}${t.fee != null ? `<span class="task-fee">${money(t.fee)}</span>` : ''}${t.due ? `<span class="task-due ${!t.done && t.due < today() ? 'overdue' : ''}">Due ${formatDate(t.due)}${!t.done && t.due < today() ? ' · Overdue' : ''}</span>` : ''}</label><button class="delete-task" data-edit-due="${escapeHTML(t.id)}">Due date</button><button class="delete-task" data-edit-task="${escapeHTML(t.id)}" aria-label="Edit task fee">Edit fee</button><button class="delete-task" data-delete-task="${escapeHTML(t.id)}" aria-label="Delete task">✕</button></div>`).join('') : '<div class="empty"><span class="empty-icon">☑</span>A fresh start. Add your first to-do!</div>';
  $('#task-progress').textContent = `${tasks.length - remaining} of ${tasks.length} completed`;
  $('#shoot-list').innerHTML = shoots.length ? shoots.map(s => `<div class="task-item ${s.done ? 'done' : ''}"><input type="checkbox" id="shoot-${escapeHTML(s.id)}" data-shoot-toggle="${escapeHTML(s.id)}" ${s.done ? 'checked' : ''}><label for="shoot-${escapeHTML(s.id)}">${escapeHTML(s.text)}<span class="shoot-meta">${escapeHTML(s.type)} · ${formatDate(s.date)}</span></label><button class="delete-task" data-shoot-delete="${escapeHTML(s.id)}" aria-label="Delete shoot">✕</button></div>`).join('') : '<div class="empty"><span class="empty-icon">◷</span>No shoots scheduled yet.<br>Add a pre-nuptial or photoshoot above.</div>';
}
const dialog = $('#project-dialog');
const form = $('#project-form');
let editingId = null;
function openProject(project) {
  form.reset(); editingId = project?.id || null;
  $('#dialog-title').innerHTML = project ? 'Edit project<span class="orange">.</span>' : 'New project<span class="orange">.</span>';
  if (project) for (const key of ['name','client','type','date','status','fee','paid','notes']) form.elements[key].value = project[key] ?? '';
  dialog.showModal();
}
['#add-project-top','#add-project-list'].forEach(id => $(id).addEventListener('click', () => openProject()));
$('#close-dialog').addEventListener('click', () => dialog.close());
form.addEventListener('submit', event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  if (Number(values.paid) > Number(values.fee)) { alert('Amount paid cannot be greater than the total fee.'); return; }
  const project = { ...values, id: editingId || uid(), fee: Number(values.fee), paid: Number(values.paid) };
  if (editingId) data.projects = data.projects.map(p => p.id === editingId ? project : p); else data.projects.push(project);
  save(); dialog.close();
});
$('#project-list').addEventListener('click', event => {
  const edit = event.target.dataset.edit, remove = event.target.dataset.deleteProject;
  if (edit) openProject(data.projects.find(p => p.id === edit));
  if (remove && confirm('Delete this project? This cannot be undone.')) { data.projects = data.projects.filter(p => p.id !== remove); save(); }
});
const paymentDialog = $('#payment-dialog');
const paymentForm = $('#payment-form');
let paymentId = null;
$('#payment-list').addEventListener('click', event => {
  const id = event.target.dataset.payment;
  const project = data.projects.find(p => p.id === id);
  if (!project) return;
  paymentId = id;
  $('#payment-dialog-title').textContent = project.name;
  paymentForm.elements.fee.value = project.fee;
  paymentForm.elements.paid.value = project.paid;
  paymentDialog.showModal();
});
$('#close-payment').addEventListener('click', () => paymentDialog.close());
paymentForm.addEventListener('submit', event => {
  event.preventDefault();
  const fee = Number(paymentForm.elements.fee.value), paid = Number(paymentForm.elements.paid.value);
  if (paid > fee) { alert('Amount paid cannot be greater than the total fee.'); return; }
  const project = data.projects.find(p => p.id === paymentId);
  if (!project) return;
  project.fee = fee; project.paid = paid;
  save(); paymentDialog.close();
});
$('#task-form').addEventListener('submit', event => { event.preventDefault(); const input = $('#task-input'); const feeInput = $('#task-fee'); const dueInput = $('#task-due'); const text = input.value.trim(); if (!text) return; const fee = feeInput.value === '' ? null : Number(feeInput.value); data.tasks.push({ id: uid(), text, done: false, fee, due: dueInput.value || null }); input.value = ''; feeInput.value = ''; dueInput.value = ''; save(); });
$('#task-list').addEventListener('change', event => { const task = data.tasks.find(t => t.id === event.target.dataset.toggle); if (task) { task.done = event.target.checked; save(); } });
$('#task-list').addEventListener('click', event => {
  const id = event.target.dataset.deleteTask;
  if (id) { data.tasks = data.tasks.filter(t => t.id !== id); save(); return; }
  const dueTask = data.tasks.find(t => t.id === event.target.dataset.editDue);
  if (dueTask) { editingTaskDueId = dueTask.id; $('#task-due-form').elements.due.value = dueTask.due || ''; $('#task-due-dialog').showModal(); return; }
  const task = data.tasks.find(t => t.id === event.target.dataset.editTask);
  if (!task) return;
  const value = prompt('Task fee in pesos (leave blank to remove):', task.fee ?? '');
  if (value === null) return;
  const trimmed = value.trim();
  if (trimmed && (!/^\d+(\.\d{1,2})?$/.test(trimmed) || !Number.isFinite(Number(trimmed)))) { alert('Enter a valid non-negative amount (up to 2 decimal places).'); return; }
  task.fee = trimmed ? Number(trimmed) : null;
  save();
});
let editingTaskDueId = null;
$('#close-task-due').addEventListener('click', () => $('#task-due-dialog').close());
$('#task-due-form').addEventListener('submit', event => {
  event.preventDefault();
  const task = data.tasks.find(t => t.id === editingTaskDueId && t.kind !== 'shoot');
  if (task) { task.due = event.currentTarget.elements.due.value || null; save(); }
  $('#task-due-dialog').close();
});
$('#shoot-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  if (!name) return;
  data.tasks.push({ id: uid(), kind: 'shoot', text: name, type: form.elements.type.value, date: form.elements.date.value, done: false });
  form.reset();
  save();
});
$('#shoot-list').addEventListener('change', event => {
  const shoot = data.tasks.find(t => t.id === event.target.dataset.shootToggle && t.kind === 'shoot');
  if (shoot) { shoot.done = event.target.checked; save(); }
});
$('#shoot-list').addEventListener('click', event => {
  const id = event.target.dataset.shootDelete;
  if (id && confirm('Delete this scheduled shoot?')) { data.tasks = data.tasks.filter(t => t.id !== id); save(); }
});
render();
$('#calendar-prev').addEventListener('click', () => { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1); calendarSelected = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}-01`; renderCalendar(); });
$('#calendar-next').addEventListener('click', () => { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1); calendarSelected = `${calendarMonth.getFullYear()}-${String(calendarMonth.getMonth() + 1).padStart(2, '0')}-01`; renderCalendar(); });
$('#calendar-today').addEventListener('click', () => { calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1); calendarSelected = today(); renderCalendar(); });
$('#calendar-grid').addEventListener('click', event => { const button = event.target.closest('[data-calendar-date]'); if (button) { calendarSelected = button.dataset.calendarDate; renderCalendar(); } });
$('#project-filter').addEventListener('change', () => { projectLimit = 5; render(); });
$('#show-more-projects').addEventListener('click', () => { projectLimit += 5; render(); });

async function loadWorkspace(user) {
  currentUser = user;
  $('#auth-screen').hidden = true;
  $('.app').hidden = true;
  $('#sync-status').textContent = 'Loading…';
  const { data: workspace, error } = await supabase.from('workspaces').select('projects,tasks').eq('user_id', user.id).maybeSingle();
  if (error) {
    currentUser = null;
    $('#auth-screen').hidden = false;
    $('#auth-message').textContent = 'Could not load workspace: ' + error.message;
    await supabase.auth.signOut();
    return;
  }
  if (user.email?.toLowerCase() !== 'chaw@gmail.com') {
    currentUser = null;
    $('#auth-screen').hidden = false;
    $('#auth-message').textContent = 'This account is not authorized.';
    await supabase.auth.signOut();
    return;
  }
  if (workspace) data = { projects: workspace.projects || [], tasks: workspace.tasks || [] };
  else {
    const local = data;
    data = { projects: [], tasks: [] };
    if ((local.projects.length || local.tasks.length) && confirm('May existing data sa browser na ito. Import sa iyong online workspace?')) data = local;
  }
  render();
  $('.app').hidden = false;
  $('#sync-status').textContent = 'Synced ✓';
  if (!workspace) save();
}
$('#auth-form').addEventListener('submit', async event => {
  event.preventDefault();
  const authForm = event.currentTarget;
  const button = authForm.querySelector('button');
  button.disabled = true;
  $('#auth-message').textContent = 'Logging in…';
  try {
    const { data: result, error } = await supabase.auth.signInWithPassword({ email: authForm.elements.email.value.trim(), password: authForm.elements.password.value });
    if (error) { $('#auth-message').textContent = error.message; return; }
    authForm.elements.password.value = '';
    $('#auth-message').textContent = 'Loading your workspace…';
    await loadWorkspace(result.user);
  } catch (error) {
    $('#auth-screen').hidden = false;
    $('#auth-message').textContent = 'Could not log in or load your workspace. Please try again.';
    console.error(error);
  } finally {
    button.disabled = false;
  }
});
$('#logout').addEventListener('click', async () => {
  await saveQueue;
  const { error } = await supabase.auth.signOut();
  if (error) { alert(error.message); return; }
  currentUser = null;
  data = { projects: [], tasks: [] };
  render();
  $('.app').hidden = true;
  $('#auth-screen').hidden = false;
  $('#auth-message').textContent = '';
});
$('.app').hidden = true;
supabase.auth.getSession().then(({ data: result }) => { if (result.session?.user) loadWorkspace(result.session.user); });
