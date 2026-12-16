import { expect, it } from 'vitest';
import { play } from '../src/data/demo';
import { explain, guide } from '../src/data/guide';
import { labs } from '../src/data/labs';
import { labPictures, missionMaps } from '../src/data/pictures';
import { missions } from '../src/sim/missions';

it('explains every command that a mission teaches', () => {
  for (const m of missions) for (const [c] of m.learn) expect(explain(c), `${m.id}: ${c}`).toBeDefined();
});
it('has a picture for every mission and lab', () => {
  expect(Object.keys(missionMaps).sort()).toEqual(missions.map((m) => m.id).sort());
  expect(Object.keys(labPictures).sort()).toEqual(labs.map((l) => l.id).sort());
});
it('practises every command in at least one mission', () => {
  const used = new Set(missions.flatMap((m) => m.learn.map(([c]) => explain(c)!.id)));
  expect(guide.filter((g) => !used.has(g.id)).map((g) => g.id)).toEqual([]);
  expect(new Set(guide.map((g) => g.id)).size).toBe(guide.length);
});
it.each(guide.map((g) => [g.id, g] as const))('replay of %s runs cleanly', (_, g) => {
  for (const s of play(g)) expect(s.out + s.err, s.line).not.toMatch(/command not found|syntax error|not support|usage:|undefined/i);
});
