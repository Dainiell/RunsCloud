import { describe, expect, it } from 'vitest';
import { judge, plain, tip } from '../src/sim/coach';
import { guides, type Step } from '../src/sim/guides';
import { Machine } from '../src/sim/machine';
import { missions } from '../src/sim/missions';
import { Shell } from '../src/sim/shell';

const boot = (id: string) => {
  const m = new Machine();
  missions.find((x) => x.id === id)!.setup(m);
  return new Shell(m);
};
/** Do what the learner does: run the command, then write and save the file if the step has one. */
const act = (sh: Shell, s: Step) => {
  const r = sh.run(s.run);
  const ask = sh.request;
  if (s.file) {
    expect(ask, s.run).toMatchObject({ kind: 'edit', path: s.file.path });
    const before = sh.m.read(s.file.path);
    if ('from' in s.file) expect(before).toContain(s.file.from);
    expect(sh.writeFor(s.file.path, 'text' in s.file ? s.file.text : before.replace(s.file.from, s.file.to), false, (ask as { user: string }).user)).toBe('');
  }
  return { line: s.run, code: r.code, err: r.err, out: r.out };
};

describe('guides', () => {
  it('exist for every mission', () => expect(Object.keys(guides).sort()).toEqual(missions.map((m) => m.id).sort()));
  for (const ms of missions) {
    it(`${ms.id}: every step works in order, and the last one solves the mission`, () => {
      const sh = boot(ms.id);
      for (const s of guides[ms.id]!.steps) {
        expect(s.ok?.(sh.m, sh) ?? false, `already true: ${s.do}`).toBe(false);
        const r = act(sh, s);
        expect(r.err, s.run).not.toMatch(/command not found|syntax error|not support|usage:/i);
        expect(judge(s, sh.m, sh, r).done, s.do).toBe(true);
      }
      expect(ms.checks.filter((c) => !c.test(sh.m, sh)).map((c) => c.text)).toEqual([]);
    });
    it(`${ms.id}: keeps its sentences short`, () => {
      for (const s of guides[ms.id]!.steps) for (const t of [s.do, s.why, s.see]) for (const x of t.split(/(?<=[.?!])\s/)) expect(x.split(' ').length, x).toBeLessThanOrEqual(24);
    });
  }
});

describe('coach', () => {
  const step = guides['broken-service']!.steps;
  it('ignores spaces, quotes and the way to write home', () => {
    expect(plain('cat  ~/a/')).toBe(plain('cat /home/ops/a'));
    expect(plain('echo "a">>~/x')).toBe(plain("echo 'a' >> ~/x"));
  });
  it('accepts another way to the same result', () => {
    const sh = boot('broken-service');
    sh.run("sudo sed -i 's/^DB_URL=/DATABASE_URL=/' /etc/checkout/checkout.env");
    expect(judge(step[3]!, sh.m, sh).done).toBe(true);
    expect(judge(step[0]!, sh.m, sh, { line: 'journalctl -u checkout-api', code: 0, err: '' }).done).toBe(true);
  });
  it('explains what is missing', () => {
    const sh = boot('broken-service');
    const say = (n: number, line: string, err = '') => judge(step[n]!, sh.m, sh, { line, code: 1, err }).say;
    expect(say(4, 'systemctl restart checkout-api')).toMatch(/sudo/);
    expect(say(4, 'sudo systemctl restart checkout-api')).toMatch(/earlier step/);
    expect(say(1, 'cat /etc/checkout')).toMatch(/Close/);
    expect(say(1, 'kat x', 'bash: kat: command not found')).toMatch(/letter by letter/);
  });
  it('adds a tip to common errors', () => {
    expect(tip('cat FILE', 'x')).toMatch(/placeholders/);
    expect(tip('nano /etc/x', 'Permission denied')).toMatch(/sudo/);
    expect(tip('sudo -u intern cat /etc/x', 'Permission denied')).toBe('');
  });
});
