import {
  activeCategories, categoryPaths, createDayReader, getBuckets, getSettings, goalsFrom, saveGoals,
} from './api.js';
import { breakdownPie, progressRing, sliceClass } from './charts.js';
import { editIcon, trashIcon } from './icons.js';
import { breakdown, rowsForGoal, timeBy, totalSeconds } from './matching.js';
import { DEFAULTS, daysBetween, goalPeriod } from './periods.js';
import { calculateProgress } from './progress.js';
import { applyTheme, loadDashboardStyles } from './theme.js';

const REFRESH_MS = 60_000;
const MAX_CUSTOM_DAYS = 366;
const root = document.getElementById('app');

const state = {
  settings: {},
  source: '', // which devices and categories readDays was made for
  turn: 0, // the newest refresh or save, so a slower, older one can't undo it
  goals: [],
  categories: [],
  readDays: null, // set once ActivityWatch has answered
  recent: [],
  cards: [],
  open: null, // the id of the goal being looked at
  form: null,
  error: '',
};

// ---- small helpers ----

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if (name in node) node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children.flat().filter(Boolean));
  return node;
}

function formatTime(seconds) {
  if (seconds >= 0.5 && seconds < 59.5) return `${Math.round(seconds)}s`;
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes}m`;
  return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
}

const formatDate = (date) => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const isoDate = (date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

function trackerName(tracker) {
  if (tracker.by === 'category') return tracker.value.join(' > ');
  return tracker.by === 'app' ? tracker.value : `“${tracker.value}”`;
}

const goalName = (goal) => goal.name || goal.trackers.map(trackerName).join(' + ');

// ---- what a card says ----

function timelineText(goal, period) {
  if (goal.timeline.type === 'day') return 'Today';
  if (goal.timeline.type === 'week') return 'This week';
  if (goal.timeline.type === 'month') return 'This month';
  return `${formatDate(period.start)} to ${formatDate(period.days.at(-1).start)}`;
}

function statusText(progress, period) {
  const left = `${formatTime(progress.left)} left`;
  const perDay = `${progress.perDay < 60 ? 'under a minute' : `about ${formatTime(progress.perDay)}`} a day`;
  const spread = progress.daysLeft > 1;
  switch (progress.status) {
    case 'upcoming': return `Starts ${formatDate(period.start)}`;
    case 'done': return '✓ Done';
    case 'missed': return `✕ Missed by ${formatTime(progress.left)}`;
    case 'on-track': return spread ? `On track, ${perDay}` : left;
    case 'behind': return spread ? `↓ Behind, needs ${perDay}` : `↓ Behind, ${left}`;
    case 'over': return `✕ Over by ${formatTime(progress.over)}`;
    case 'close': return `! Close to your limit, ${left}`;
    case 'kept': return '✓ Stayed under';
    default: return left;
  }
}

const TONES = { done: 'good', kept: 'good', behind: 'warning', close: 'warning', over: 'bad', missed: 'bad' };

// ---- loading and saving ----

/** Reads everything again, since settings and devices can change while the page is open. */
async function refresh() {
  const turn = ++state.turn;
  const settings = { ...DEFAULTS, ...(await getSettings()) };
  const devices = await getBuckets();
  if (devices.length === 0) throw new Error('No window activity found. Check that ActivityWatch is tracking this device.');
  const categories = activeCategories(settings);
  // The reader remembers finished days, so only replace it when it has to be.
  const source = JSON.stringify([devices.map(({ window, afk }) => `${window} ${afk}`).sort(), categories]);
  const readDays = source === state.source ? state.readDays : createDayReader(devices, categories);

  const now = new Date();
  const goals = goalsFrom(settings);
  const periods = goals.map((goal) => goalPeriod(goal.timeline, now, settings));
  const rowsByDay = await readDays(periods.flatMap((period) => period.days), now);
  if (turn !== state.turn) return;

  await applyTheme(settings.theme);
  document.getElementById('activity-link').href = `/#/activity/${encodeURIComponent(devices[0].host)}`;
  Object.assign(state, { settings, source, categories, readDays, goals });
  state.cards = goals.map((goal, index) => {
    const period = periods[index];
    const rows = rowsForGoal(
      period.days.flatMap((day) => rowsByDay.get(day.start.toISOString()) ?? []),
      goal.trackers
    );
    const tracked = totalSeconds(rows);
    const progress = calculateProgress({
      kind: goal.kind,
      target: goal.target,
      tracked,
      daysTotal: period.daysTotal,
      daysFinished: period.daysFinished,
      phase: period.phase,
    });
    return { goal, period, rows, tracked, progress };
  });
}

async function store(change) {
  // Read first, so a goal added in another tab since this page opened survives.
  const next = change(goalsFrom(await getSettings()));
  await saveGoals(next);
  state.turn++;
}

/** The last two weeks of activity, so the goal form can list apps and show what matches. */
async function loadRecent() {
  const now = new Date();
  const days = Array.from({ length: 14 }, (_, i) => {
    const noon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
    return goalPeriod({ type: 'day' }, noon, state.settings).days[0];
  });
  state.recent = [...(await state.readDays(days, now)).values()].flat();
}

// ---- cards ----

function card({ goal, period, rows, tracked, progress }) {
  const open = state.open === goal.id;
  const amounts = `${formatTime(tracked)} of ${formatTime(goal.target)}`;
  const kind = goal.kind === 'at-most' ? 'At most' : 'At least';
  const toggle = () => {
    show(open ? null : goal.id);
    root.querySelector(`[data-goal="${CSS.escape(goal.id)}"]`)?.focus();
  };

  const summary = h('button', {
    type: 'button', className: 'summary', 'aria-expanded': String(open), 'data-goal': goal.id, onclick: toggle,
  },
    progressRing({
      fraction: progress.fraction,
      tone: TONES[progress.status] ?? 'accent',
      label: amounts,
      value: formatTime(tracked),
      caption: `of ${formatTime(goal.target)}`,
    }),
    h('span', {},
      h('span', { className: 'name' }, goalName(goal)),
      h('span', { className: 'muted' }, `${kind} ${formatTime(goal.target)} · ${timelineText(goal, period)}`),
      h('span', { className: 'status' }, statusText(progress, period))));
  const edit = h('button', {
    type: 'button',
    className: 'btn btn-sm btn-outline-secondary rounded-pill border-0',
    title: 'Edit goal',
    'aria-label': `Edit ${goalName(goal)}`,
    onclick: () => openForm(goal),
  }, editIcon());

  return h('article', { className: open ? 'goal open' : 'goal' },
    h('div', { className: 'goal-row' }, summary, edit),
    open && details(rows));
}

function details(rows) {
  const total = totalSeconds(rows);
  const { field, parts } = breakdown(rows);
  const share = (part) => `${Math.round((part.seconds / total) * 100)}%`;

  return h('div', { className: 'details' },
    total > 0
      ? [
          h('h2', {}, field === 'app' ? 'Time by app' : 'Time by window title'),
          h('div', { className: 'split' },
            breakdownPie(parts, (part) => `${part.name}: ${formatTime(part.seconds)} (${share(part)})`),
            h('ul', { className: 'parts' }, parts.map((part, index) =>
              h('li', {},
                h('span', { className: `swatch ${sliceClass(part, index)}` }),
                h('span', { className: 'part-name' }, part.name),
                h('span', { className: 'part-time muted' }, `${formatTime(part.seconds)} · ${share(part)}`))))),
        ]
      : h('p', { className: 'muted' }, 'Nothing tracked for this goal yet.'));
}

// ---- the goal form ----

/** A field with its label attached, as in ActivityWatch's category editor. */
function labelled(text, field, side = 'prepend') {
  const label = h('div', { className: `input-group-${side}` }, h('span', { className: 'input-group-text' }, text));
  return h('div', { className: 'input-group' }, ...(side === 'prepend' ? [label, field] : [field, label]));
}

function select(options, value, props = {}) {
  const className = `custom-select ${props.className ?? ''}`;
  const node = h('select', { ...props, className }, options.map(([key, text]) => h('option', { value: key }, text)));
  node.value = value;
  return node;
}

const OTHER_APP = '//other';

/** Apps used lately, most used first, plus the one the goal already has. */
function appSelect(current) {
  const apps = timeBy('app', state.recent).filter((part) => part.name);
  const options = apps.map(({ name, seconds }) => [name, `${name} (${formatTime(seconds)})`]);
  const known = apps.find(({ name }) => name.toLowerCase() === current.toLowerCase())?.name;
  if (current && !known) options.push([current, current]);
  return select(
    [['', 'Choose an app'], ...options, [OTHER_APP, 'Another app…']],
    known ?? current,
    { className: 'grow', required: true, 'aria-label': 'App' }
  );
}

function foundText(tracker) {
  if (tracker.value.length === 0) return '';
  const rows = rowsForGoal(state.recent, [tracker]);
  if (rows.length === 0) return 'Nothing found in the last two weeks. You can still save it.';
  return `Found: ${formatTime(totalSeconds(rows))} in the last two weeks`;
}

function trackerRow(tracker, removable) {
  const by = select(
    [
      ['app', 'App'],
      ['title', 'Window title contains'],
      ['title-exact', 'Window title is exactly'],
      ['category', 'Category'],
    ],
    tracker.by,
    { 'aria-label': 'Track by' }
  );
  const fields = h('div', { className: 'fields' }, by);
  const found = h('p', { className: 'found muted', role: 'status' });
  let input;

  const read = () => ({
    by: by.value,
    value: by.value === 'category' ? JSON.parse(input.value || '[]') : input.value.trim(),
  });
  const setInput = (next) => {
    if (input) input.replaceWith(next);
    else by.after(next);
    input = next;
    input.addEventListener('input', () => {
      if (by.value === 'app' && input.value === OTHER_APP) {
        setInput(textBox('', 'Type the name ActivityWatch shows'));
        input.focus();
      } else {
        found.textContent = foundText(read());
      }
    });
    found.textContent = foundText(read());
  };
  const textBox = (value, placeholder) => h('input', {
    className: 'form-control grow',
    required: true,
    value,
    placeholder,
    autocomplete: 'off',
    'aria-label': 'What to track',
  });

  const fill = (value) => {
    if (by.value === 'category') {
      const options = categoryPaths(state.categories).map((path) => [JSON.stringify(path), path.join(' > ')]);
      const current = Array.isArray(value) ? JSON.stringify(value) : options[0]?.[0];
      if (Array.isArray(value) && !options.some(([key]) => key === current)) {
        options.push([current, `${value.join(' > ')} (no longer exists)`]);
      }
      setInput(select(options, current, { className: 'grow', 'aria-label': 'Category' }));
    } else if (by.value === 'app') {
      setInput(appSelect(value));
    } else {
      setInput(textBox(value, 'For example, LeetCode'));
    }
  };

  fill(tracker.value);
  by.addEventListener('change', () => fill(''));
  const row = h('div', { className: 'tracker' }, fields, found);
  if (removable) fields.append(h('button', { type: 'button', className: 'btn btn-outline-secondary', onclick: () => row.remove() }, 'Remove'));
  row.read = read;
  return row;
}

function buildForm(goal) {
  const today = new Date();
  const dates = goal?.timeline.type === 'custom'
    ? goal.timeline
    : { from: isoDate(today), to: isoDate(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 29)) };
  const totalMinutes = Math.round((goal?.target ?? 36_000) / 60);

  const kind = select([['at-least', 'At least'], ['at-most', 'At most']], goal?.kind ?? 'at-least', { 'aria-label': 'Goal or limit' });
  const hours = h('input', { className: 'form-control', type: 'number', min: 0, max: 9999, step: 1, value: Math.floor(totalMinutes / 60), 'aria-label': 'Hours' });
  const minutes = h('input', { className: 'form-control', type: 'number', min: 0, max: 59, step: 1, value: totalMinutes % 60, 'aria-label': 'Minutes' });
  const timeline = select(
    [['day', 'Every day'], ['week', 'Every week'], ['month', 'Every month'], ['custom', 'Custom dates']],
    goal?.timeline.type ?? 'week',
    { 'aria-label': 'Timeline' }
  );
  const from = h('input', { className: 'form-control', type: 'date', value: dates.from, 'aria-label': 'First day' });
  const to = h('input', { className: 'form-control', type: 'date', value: dates.to, 'aria-label': 'Last day' });
  const dateRow = h('div', { className: 'fields dates', hidden: timeline.value !== 'custom' }, labelled('From', from), labelled('To', to));
  timeline.addEventListener('change', () => { dateRow.hidden = timeline.value !== 'custom'; });
  const name = h('input', { className: 'form-control', 'aria-label': 'Name', value: goal?.name ?? '', maxLength: 80, placeholder: 'Optional' });
  const trackers = h('div', {},
    (goal?.trackers ?? [{ by: 'app', value: '' }]).map((tracker, index) => trackerRow(tracker, index > 0)));
  const problem = h('p', { className: 'error', role: 'alert', hidden: true });
  const submit = h('button', { type: 'submit', className: 'btn btn-primary' }, 'Save');

  const read = () => {
    const target = (Number(hours.value) * 60 + Number(minutes.value)) * 60;
    if (!(target > 0)) throw new Error('Set a time longer than zero.');
    const list = [...trackers.children].map((row) => row.read());
    if (list.some((tracker) => tracker.value.length === 0)) throw new Error('Fill in what to track.');
    const span = { type: timeline.value };
    if (span.type === 'custom') {
      if (!from.value || !to.value) throw new Error('Choose both dates.');
      const length = daysBetween(from.value, to.value) + 1;
      if (length < 1) throw new Error('The last day is before the first day.');
      if (length > MAX_CUSTOM_DAYS) throw new Error(`Custom dates can cover up to ${MAX_CUSTOM_DAYS} days.`);
      Object.assign(span, { from: from.value, to: to.value });
    }
    return {
      id: goal?.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      name: name.value.trim(),
      kind: kind.value,
      target,
      trackers: list,
      timeline: span,
    };
  };

  /** Saves a change to the goals and closes the form, or says why it can't. */
  const finish = async (change) => {
    problem.hidden = true;
    submit.disabled = true;
    try {
      await store(change());
      state.form = null;
      run(refresh);
    } catch (error) {
      problem.textContent = error.message;
      problem.hidden = false;
      submit.disabled = false;
    }
  };
  const save = (event) => {
    event.preventDefault();
    finish(() => {
      const saved = read();
      return (goals) =>
        goals.some((other) => other.id === saved.id)
          ? goals.map((other) => (other.id === saved.id ? saved : other))
          : [...goals, saved];
    });
  };
  const close = () => { state.form = null; draw(); };

  const removeText = h('span', {}, 'Remove goal');
  let sure = false;
  const remove = () => {
    // Asked on the button: browser pop-ups are awkward inside the dashboard.
    if (sure) finish(() => (goals) => goals.filter((other) => other.id !== goal.id));
    sure = true;
    removeText.textContent = 'Really remove this goal?';
  };

  const addTracker = () => trackers.append(trackerRow({ by: 'app', value: '' }, true));
  return h('form', { className: 'modal-content', onsubmit: save },
    h('div', { className: 'modal-header' },
      h('h2', { className: 'modal-title' }, goal ? 'Edit goal' : 'New goal'),
      h('button', { type: 'button', className: 'close', 'aria-label': 'Close', onclick: close }, '×')),
    h('div', { className: 'modal-body' },
      labelled('Name', name),
      h('hr'),
      h('fieldset', {},
        h('legend', {}, 'Goal'),
        h('div', { className: 'fields' }, kind, labelled('hours', hours, 'append'), labelled('minutes', minutes, 'append'))),
      h('hr'),
      h('fieldset', {},
        h('legend', {}, 'Track'),
        trackers,
        h('button', { type: 'button', className: 'btn btn-sm btn-link', onclick: addTracker }, '+ Add another')),
      h('hr'),
      h('fieldset', {},
        h('legend', {}, 'Timeline'),
        labelled('When', timeline),
        dateRow),
      goal && h('hr'),
      goal && h('button', { type: 'button', className: 'btn btn-danger', onclick: remove }, trashIcon(), removeText),
      problem),
    h('div', { className: 'modal-footer' },
      h('button', { type: 'button', className: 'btn btn-secondary', onclick: close }, 'Cancel'),
      submit));
}

async function openForm(goal) {
  await loadRecent().catch(() => {}); // the form still works without it
  state.form = buildForm(goal);
  draw();
  state.form.querySelector('input').focus();
  state.form.scrollIntoView({ block: 'nearest' });
}

// ---- the page ----

function draw() {
  const ready = Boolean(state.readDays);
  const empty = ready && state.goals.length === 0;
  // One thing at a time: the form, the open goal, or all goals.
  const opened = state.cards.find(({ goal }) => goal.id === state.open);
  const cards = opened ? [opened] : state.cards;
  const button = (text, onclick) =>
    h('button', { type: 'button', className: 'btn btn-sm btn-outline-dark', onclick }, text);
  const add = () => button('Add goal', () => openForm());
  const back = () => button('All goals', () => show(null));
  const focused = document.activeElement?.dataset.goal;

  root.replaceChildren(...[
    h('header', {}, h('h1', {}, 'Goals'), ready && !empty && !state.form && (opened ? back() : add())),
    state.error && h('p', { className: 'error', role: 'alert' }, state.error),
    state.form,
    !state.form && cards.length > 0 && h('div', { className: 'goals' }, cards.map(card)),
    !state.form && empty && h('div', { className: 'empty' }, h('p', {}, 'Set your first goal, like 10 hours of VS Code a week.'), add()),
  ].filter(Boolean));
  if (focused) root.querySelector(`[data-goal="${CSS.escape(focused)}"]`)?.focus();
}

/** Opens one goal, or goes back to all of them. */
function show(id) {
  state.open = id;
  draw();
}

async function run(task) {
  try {
    await task();
    state.error = '';
  } catch (error) {
    state.error = error.message;
  }
  // Redrawing would interrupt someone typing. Closing the form draws the page.
  if (!state.form) draw();
}

function fitInsideDashboard() {
  // ActivityWatch shows custom pages in a small fixed frame. Both come from the
  // same address, so the page can size its own frame to fit.
  let frame = null;
  try {
    frame = window.frameElement;
  } catch {
    // Framed by some other site: leave the size alone.
  }
  if (!frame) return;
  document.documentElement.classList.add('embedded');
  frame.style.width = '100%';
  new ResizeObserver(() => {
    frame.style.height = `${Math.ceil(root.getBoundingClientRect().height) + 4}px`;
  }).observe(root);
}

fitInsideDashboard();
await loadDashboardStyles();
await run(refresh);
if (state.readDays) loadRecent().catch(() => {}); // so the goal form opens quickly
setInterval(() => {
  if (!document.hidden && !state.form) run(refresh);
}, REFRESH_MS);
