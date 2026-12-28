// How is a goal going? Pure maths: no dates, no ActivityWatch, no page.

const CLOSE_TO_LIMIT = 0.8;

/**
 * @param {object} input
 * @param {'at-least'|'at-most'} input.kind  a goal to reach, or a limit to stay under
 * @param {number} input.target        seconds
 * @param {number} input.tracked       seconds so far
 * @param {number} input.daysTotal     days in the goal's timeline
 * @param {number} input.daysFinished  days already over (today is not one of them)
 * @param {'upcoming'|'active'|'ended'} input.phase
 * @returns {{fraction: number, left: number, over: number, perDay: number, daysLeft: number, status: string}}
 */
export function calculateProgress({ kind, target, tracked, daysTotal, daysFinished, phase }) {
  const left = Math.max(0, target - tracked);
  const daysLeft = Math.max(0, daysTotal - daysFinished);
  const result = {
    fraction: Math.min(1, tracked / target),
    left,
    over: Math.max(0, tracked - target),
    perDay: phase === 'active' && daysLeft > 0 ? left / daysLeft : 0,
    daysLeft,
  };

  if (phase === 'upcoming') return { ...result, status: 'upcoming' };

  if (kind === 'at-most') {
    if (tracked > target) return { ...result, status: 'over' };
    if (phase === 'ended') return { ...result, status: 'kept' };
    return { ...result, status: result.fraction >= CLOSE_TO_LIMIT ? 'close' : 'within' };
  }

  if (tracked >= target) return { ...result, status: 'done' };
  if (phase === 'ended') return { ...result, status: 'missed' };

  // Only finished days count towards the pace you should have kept. Otherwise
  // every weekly goal would say "behind" first thing on Monday morning.
  const expected = (target * daysFinished) / daysTotal;
  return { ...result, status: tracked >= expected ? 'on-track' : 'behind' };
}
