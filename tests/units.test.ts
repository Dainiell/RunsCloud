import { describe, expect, it } from 'vitest';
import { modules } from '../src/data/courses';
import { guide } from '../src/data/guide';
import { labs } from '../src/data/labs';
import { units } from '../src/data/units';
import { missions } from '../src/sim/missions';

const order = [...missions.map((m) => m.id), ...labs.map((l) => l.id)];

it('has a lesson for every mission and lab, and every module has missions', () => {
  expect(Object.keys(units).sort()).toEqual([...order].sort());
  expect(new Set(modules.flatMap((m) => m.missions)).size).toBe(missions.length);
});
describe.each(Object.entries(units))('%s', (id, u) => {
  it('says what you learn and what comes first', () => {
    expect(u.can).toHaveLength(3);
    for (const n of u.need) {
      expect(order, n).toContain(n);
      expect(order.indexOf(n), `${n} comes later`).toBeLessThan(order.indexOf(id));
    }
  });
  it('has three ideas in short sentences', () => {
    expect(u.ideas).toHaveLength(3);
    expect(u.ideas.some((i) => i.pic)).toBe(id !== 'account-safety' && id !== 'private-storage' && id !== 'linux-web-server');
    for (const i of u.ideas) {
      if (i.pic) expect(guide.map((g) => g.id)).toContain(i.pic);
      for (const s of i.text.split(/(?<=[.?!])\s/)) expect(s.split(' ').length, s).toBeLessThanOrEqual(26);
    }
  });
  it('has three fair questions', () => {
    expect(u.quiz).toHaveLength(3);
    for (const q of u.quiz) {
      expect(new Set(q.a).size).toBe(3);
      expect(q.a[q.right]).toBeTruthy();
      expect(q.why.length).toBeGreaterThan(20);
    }
    // A learner must not be able to guess by position.
    expect(new Set(u.quiz.map((q) => q.right)).size).toBeGreaterThan(1);
  });
});
