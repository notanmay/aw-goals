// Decides which tracked time belongs to a goal.
// A row is { app, title, category, seconds }.
// A tracker is one of:
//   { by: 'category', value: ['Work', 'Programming'] }  includes subcategories
//   { by: 'app', value: 'Code' }                        the whole app name
//   { by: 'title', value: 'LeetCode' }                  anywhere in the title
//   { by: 'title-exact', value: 'Inbox' }               the whole title

const lower = (text) => String(text ?? '').toLowerCase();

export function matches(row, tracker) {
  switch (tracker.by) {
    case 'category':
      return tracker.value.every((part, i) => row.category?.[i] === part);
    case 'app':
      return lower(row.app) === lower(tracker.value);
    case 'title':
      return lower(row.title).includes(lower(tracker.value));
    case 'title-exact':
      return lower(row.title) === lower(tracker.value);
    default:
      return false;
  }
}

/** Rows matching any tracker. `some` means a row matching two is counted once. */
export function rowsForGoal(rows, trackers) {
  return rows.filter((row) => trackers.some((tracker) => matches(row, tracker)));
}

export const totalSeconds = (rows) => rows.reduce((sum, row) => sum + row.seconds, 0);

/** Adds up time by app or by title, most first: [{ name, seconds }] */
export function timeBy(field, rows) {
  const sums = new Map();
  for (const row of rows) sums.set(row[field], (sums.get(row[field]) || 0) + row.seconds);
  return [...sums].map(([name, seconds]) => ({ name, seconds })).sort((a, b) => b.seconds - a.seconds);
}

/** Splits time by app, or by window title when it all came from one app. */
export function breakdown(rows, maxParts = 5) {
  const field = new Set(rows.map((row) => row.app)).size > 1 ? 'app' : 'title';
  // Windows can have no title for a moment, such as while an app is opening.
  // That time goes under the app's own name.
  const named = rows.map((row) => ({ ...row, [field]: row[field] || row.app || 'Untitled' }));
  const parts = timeBy(field, named);
  if (parts.length <= maxParts) return { field, parts };
  const rest = totalSeconds(parts.slice(maxParts));
  return { field, parts: [...parts.slice(0, maxParts), { name: 'Other', seconds: rest, other: true }] };
}
