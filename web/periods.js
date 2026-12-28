// Turns a goal's timeline into real start and end times.
//
// ActivityWatch lets people start their day at, say, 04:00, so 1am on Tuesday
// can still belong to Monday. Days are always built from calendar dates, never
// by adding 24 hours, because clock changes make some days 23 or 25 hours long.

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export const DEFAULTS = { startOfDay: '04:00', startOfWeek: 'Monday' }; // ActivityWatch's own

/** The moment calendar day `d` begins. `d` may overflow: day 32 is next month. */
function dayStart(y, m, d, startOfDay) {
  const [hours, minutes] = startOfDay.split(':').map(Number);
  return new Date(y, m, d, hours || 0, minutes || 0);
}

function parseDate(text) {
  const [y, m, d] = text.split('-').map(Number);
  return [y, m - 1, d];
}

/** The calendar day `now` belongs to, as [year, month, day]. */
export function logicalToday(now, startOfDay) {
  const today = [now.getFullYear(), now.getMonth(), now.getDate()];
  if (now >= dayStart(...today, startOfDay)) return today;
  const before = new Date(today[0], today[1], today[2] - 1);
  return [before.getFullYear(), before.getMonth(), before.getDate()];
}

/** Every day in the goal's current timeline, plus where we are in it. */
export function goalPeriod(timeline, now, settings = {}) {
  const startOfDay = settings.startOfDay || DEFAULTS.startOfDay;
  const [y, m, d] = logicalToday(now, startOfDay);
  let first;
  let count;

  if (timeline.type === 'day') {
    first = [y, m, d];
    count = 1;
  } else if (timeline.type === 'week') {
    const name = String(settings.startOfWeek || DEFAULTS.startOfWeek).toLowerCase();
    const weekStart = Math.max(0, WEEKDAYS.indexOf(name));
    first = [y, m, d - ((new Date(y, m, d).getDay() - weekStart + 7) % 7)];
    count = 7;
  } else if (timeline.type === 'month') {
    first = [y, m, 1];
    count = new Date(y, m + 1, 0).getDate();
  } else {
    first = parseDate(timeline.from);
    count = daysBetween(timeline.from, timeline.to) + 1; // the end date is included
  }

  const days = Array.from({ length: count }, (_, i) => ({
    start: dayStart(first[0], first[1], first[2] + i, startOfDay),
    end: dayStart(first[0], first[1], first[2] + i + 1, startOfDay),
  }));
  const start = days[0].start;
  const end = days[count - 1].end;

  return {
    start,
    end,
    days,
    daysTotal: count,
    daysFinished: days.filter((day) => day.end <= now).length,
    phase: now < start ? 'upcoming' : now >= end ? 'ended' : 'active',
  };
}

/** Whole days between two YYYY-MM-DD dates. UTC, so clock changes don't matter. */
export function daysBetween(from, to) {
  return Math.round((Date.UTC(...parseDate(to)) - Date.UTC(...parseDate(from))) / 86400000);
}
