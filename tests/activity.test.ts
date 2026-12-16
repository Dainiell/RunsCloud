import { expect, test } from 'vitest';
import { activity } from '../src/scripts/progress';
// Wednesday 16 December 2026, in local time.
const now = new Date(2026, 11, 16, 15);
const on = (...d: number[]) => Object.fromEntries(d.map((x, i) => [`topic/${i}`, new Date(2026, 11, x, 9).toISOString()]));

test('a new learner has an empty calendar', () => {
  const a = activity({}, now);
  expect([a.streak, a.today, a.active, a.days.length]).toEqual([0, 0, 0, 28]);
});
test('a streak counts days in a row, and two things on one day are one day', () => {
  expect(activity(on(16, 16, 15, 14, 12), now)).toMatchObject({ streak: 3, today: 2, active: 4 });
});
test('yesterday keeps the streak, the day before does not', () => {
  expect(activity(on(15, 14), now)).toMatchObject({ streak: 2, today: 0 });
  expect(activity(on(14, 13), now).streak).toBe(0);
});
test('the calendar starts on a Monday and leaves later days open', () => {
  const { days } = activity(on(16, 14), now);
  expect(days.slice(21)).toEqual([1, 0, 1, null, null, null, null]);
});
