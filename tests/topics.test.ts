import { expect, it } from 'vitest';
import { labs } from '../src/data/labs';
import { azure } from '../src/data/roadmap';
import { tierIds } from '../src/data/tiers';
import { stages, topics } from '../src/data/topics';
import { missions } from '../src/sim/missions';

it('goes from beginner to advanced, with unique topics', () => {
  const order = stages.map((s) => tierIds.indexOf(s.tier));
  expect(order).toEqual([...order].sort());
  expect(new Set([...topics.map((t) => t.id), ...stages.map((s) => s.id)]).size).toBeGreaterThanOrEqual(topics.length);
  expect(new Set(topics.map((t) => t.id)).size).toBe(topics.length);
});
it('links only to practice that exists', () => {
  const known = new Set([...missions.map((m) => `linux/${m.id}`), ...labs.map((l) => `azure/${l.id}`), ...azure.groups.flatMap((g) => g.labs.map((l) => l.title))]);
  for (const t of topics) for (const p of t.practice) expect(known.has(p), `${t.id}: ${p}`).toBe(true);
});
it('reaches every mission, lab and planned lab from a topic', () => {
  const used = new Set(topics.flatMap((t) => t.practice));
  const all = [...missions.map((m) => `linux/${m.id}`), ...labs.map((l) => `azure/${l.id}`), ...azure.groups.flatMap((g) => g.labs.map((l) => l.title))];
  expect(all.filter((a) => !used.has(a))).toEqual([]);
});
it('keeps names short enough for the map and uses official sites only', () => {
  for (const t of topics) {
    expect(t.name.length, t.name).toBeLessThanOrEqual(28);
    expect(new URL(t.azure.url).host).toBe('learn.microsoft.com');
    expect(new URL(t.aws.url).host).toMatch(/(^|\.)(aws\.amazon\.com|builder\.aws\.com)$/);
  }
});
