// Everything that talks to ActivityWatch.

import { defaultCategories } from './default-categories.js';

const SETTINGS_KEY = 'aw-goals';
const DAYS_PER_REQUEST = 31;

async function request(path, body) {
  const headers = { 'Content-Type': 'application/json' };
  // The dashboard keeps its API key here, for people who have turned one on.
  const token = globalThis.sessionStorage?.getItem('aw-api-token');
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`/api/0/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON. The status check below reports it.
  }
  if (!response.ok) {
    throw new Error(data?.message || `ActivityWatch answered with an error (${response.status}).`);
  }
  return data;
}

export const getSettings = () => request('settings');
export const saveGoals = (goals) => request(`settings/${SETTINGS_KEY}`, { version: 1, goals });
export const goalsFrom = (settings) => settings[SETTINGS_KEY]?.goals ?? [];

/**
 * The window and away-from-keyboard trackers of every device, newest first.
 * All of them count, because ActivityWatch can see one computer as several
 * devices: a Mac named after its network address gets a new name when that changes.
 */
export function pickBuckets(buckets) {
  const ofType = (type) =>
    Object.entries(buckets)
      .map(([id, bucket]) => ({ ...bucket, id }))
      .filter((bucket) => bucket.type === type)
      .sort((a, b) => String(b.last_updated ?? '').localeCompare(String(a.last_updated ?? '')));

  const afk = ofType('afkstatus');
  return ofType('currentwindow').map(({ id, hostname }) => ({
    host: hostname,
    window: id,
    afk: afk.find((bucket) => bucket.hostname === hostname)?.id,
  }));
}

export const getBuckets = async () => pickBuckets(await request('buckets/'));

/** The categories the user has now, or ActivityWatch's defaults. */
export function activeCategories(settings) {
  const sets = settings.category_sets ?? [];
  let list;
  if (sets.length > 0) {
    const ids = settings.active_set_ids?.length ? settings.active_set_ids : [sets[0].id];
    const active = ids.map((id) => sets.find((set) => set.id === id)).filter(Boolean);
    const hidden = new Set(active[0]?.tombstones ?? []);
    const seen = new Set();
    list = active.flatMap((set, index) =>
      set.categories.filter((category) => {
        const key = JSON.stringify(category.name);
        if (seen.has(key) || (index > 0 && hidden.has(key))) return false;
        seen.add(key);
        return true;
      })
    );
  } else {
    list = settings.classes ?? defaultCategories;
  }
  return list.filter((category) => category.rule?.type);
}

/** All category paths, including parents that have no rule of their own. */
export function categoryPaths(categories) {
  const paths = new Map();
  for (const { name } of categories) {
    for (let i = 1; i <= name.length; i++) paths.set(JSON.stringify(name.slice(0, i)), name.slice(0, i));
  }
  return [...paths.values()].sort((a, b) => a.join('>').localeCompare(b.join('>')));
}

// ActivityWatch's query language does not un-double backslashes, and reads \"
// as an escaped quote even after another backslash. This mirrors its dashboard.
function categoryRules(categories) {
  const safe = (pattern) => (pattern.endsWith('\\') ? `${pattern}(?:)` : pattern);
  const rules = categories.map(({ name, rule }) => {
    // A blank regex would match everything, so it counts as having no rule.
    const usable = rule.type === 'regex' && (rule.regex || rule.fields);
    return [name, usable ? { ...rule, regex: rule.regex ?? '' } : { type: 'none' }];
  });
  return JSON.stringify(rules, (key, value) => {
    if (key === 'regex' && value) return safe(value);
    if (key === 'fields' && value) {
      return Object.fromEntries(Object.entries(value).map(([field, pattern]) => [field, safe(pattern)]));
    }
    return value;
  }).replace(/\\\\/g, '\\');
}

export function buildQuery(devices, categories) {
  const query = ['events = [];'];
  for (const { window, afk } of devices) {
    query.push(`device = flood(query_bucket(${JSON.stringify(window)}));`);
    if (afk) {
      query.push(
        `not_afk = flood(query_bucket(${JSON.stringify(afk)}));`,
        'not_afk = filter_keyvals(not_afk, "status", ["not-afk"]);',
        'device = filter_period_intersect(device, not_afk);'
      );
    }
    // Two devices active at the same moment count once.
    query.push('events = union_no_overlap(events, device);');
  }
  query.push(
    `events = categorize(events, ${categoryRules(categories)});`,
    'events = merge_events_by_keys(events, ["app", "title", "$category"]);',
    'RETURN = events;'
  );
  return query;
}

/** Reads tracked time one day at a time, and remembers days that are over. */
export function createDayReader(devices, categories, ask = (body) => request('query/', body)) {
  const query = buildQuery(devices, categories);
  const finished = new Map();

  return async function readDays(days, now) {
    const rows = new Map();
    const missing = new Map();
    for (const day of days) {
      const key = day.start.toISOString();
      if (day.start >= now || rows.has(key) || missing.has(key)) continue;
      if (finished.has(key)) rows.set(key, finished.get(key));
      else missing.set(key, day);
    }

    const todo = [...missing];
    for (let i = 0; i < todo.length; i += DAYS_PER_REQUEST) {
      const chunk = todo.slice(i, i + DAYS_PER_REQUEST);
      const results = await ask({
        timeperiods: chunk.map(([key, day]) => `${key}/${(day.end < now ? day.end : now).toISOString()}`),
        query,
      });
      chunk.forEach(([key, day], index) => {
        const dayRows = results[index].map((event) => ({
          app: event.data.app ?? '',
          title: event.data.title ?? '',
          category: event.data.$category ?? [],
          seconds: event.duration,
        }));
        rows.set(key, dayRows);
        if (day.end <= now) finished.set(key, dayRows);
      });
    }
    return rows;
  };
}
