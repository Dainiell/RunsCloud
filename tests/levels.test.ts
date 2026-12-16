import { expect, test } from 'vitest';
import { labs } from '../src/data/labs';
import { level } from '../src/data/path';
import { awsTrack, azure } from '../src/data/roadmap';
import { tierIds } from '../src/data/tiers';
import { missions } from '../src/sim/missions';

test('every mission and lab is in exactly one level', () => {
  const ids = tierIds.flatMap((t) => level(t).items.map((i) => i.id));
  expect(ids.sort()).toEqual([...missions.map((m) => `linux/${m.id}`), ...labs.map((l) => `azure/${l.id}`)].sort());
});
test('missions are numbered from easy to hard', () => {
  const order = missions.map((m) => tierIds.indexOf(m.tier));
  expect(order).toEqual([...order].sort());
});
test('no level is empty, and no planned lab was lost', () => {
  for (const p of [azure, awsTrack]) for (const t of tierIds) expect(p.groups.filter((g) => g.tier === t).flatMap((g) => g.labs).length).toBeGreaterThan(0);
  const count = (p: typeof azure) => p.groups.reduce((n, g) => n + g.labs.length, 0);
  expect([count(azure), count(awsTrack)]).toEqual([31, 13]);
});
