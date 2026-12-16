import { judge, type Ran } from '../sim/coach';
import { guides } from '../sim/guides';
import type { Machine } from '../sim/machine';
import type { Shell } from '../sim/shell';
import { reveal } from './stage';

export type Checked = { id: string; results: boolean[]; m: Machine; sh: Shell; ran?: Ran; reset?: boolean; saved?: boolean };

const root = document.querySelector<HTMLElement>('[data-guide]')!;
const id = root.dataset['guide']!;
const steps = guides[id]!.steps;
const pages = [...root.querySelectorAll<HTMLElement>('[data-page]')];
const at = root.querySelector('[data-at]')!;
const segs = [...root.querySelectorAll<HTMLElement>('.segs i')];
const back = document.querySelector<HTMLElement>('[data-back]')!;
const key = `runscloud:guide:${id}`;

/** Counted from 1, like the learner does. */
let now = 1;
let last: Checked | undefined;
const done = new Set<number>();

const remember = () => {
  try {
    sessionStorage.setItem(key, JSON.stringify({ now, done: [...done] }));
  } catch {
    /* Without storage, the guide starts from the beginning after a reload. */
  }
};
const show = () => {
  pages.forEach((p, n) => {
    p.classList.toggle('is-now', n + 1 === now);
    p.classList.toggle('is-done', done.has(n + 1));
  });
  back.hidden = true;
  at.textContent = `Step ${now} of ${steps.length}`;
  segs.forEach((s, n) => {
    s.classList.toggle('is-done', done.has(n + 1));
    s.classList.toggle('is-now', n + 1 === now);
  });
  remember();
};
const say = (text: string) => {
  const el = pages[now - 1]!.querySelector('[data-say]')!;
  el.textContent = text;
};
const check = (e: Checked) => {
  if (done.has(now)) return;
  const r = judge(steps[now - 1]!, e.m, e.sh, e.ran);
  if (r.done) {
    done.add(now);
    say('That worked.');
    if (e.ran || e.saved) document.dispatchEvent(new CustomEvent('term:note', { detail: `Step ${now} is done. The guide explains the answer.` }));
    show();
    back.hidden = !(e.ran || e.saved);
  } else if (e.saved) say('The file is saved, but the change is not right yet. Open it again and compare it with the text above.');
  else if (e.ran) say(r.say);
};
const go = (n: number) => {
  if (n > steps.length) {
    const end = document.querySelector<HTMLElement>('#recap h2')!;
    reveal(end);
    document.querySelector('[data-stages]')!.scrollIntoView();
    end.focus({ preventScroll: true });
    return;
  }
  now = n;
  say('');
  show();
  // A step can be finished already, for example when somebody works ahead.
  if (last) check({ ...last, ran: undefined, saved: false });
  root.scrollIntoView({ block: 'nearest' });
  pages[now - 1]!.querySelector<HTMLElement>('h3')!.focus({ preventScroll: true });
};

root.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-go]');
  if (b) go(Number(b.dataset['go']));
});
back.querySelector('button')!.addEventListener('click', () => {
  const box = pages[now - 1]!.querySelector<HTMLElement>('[data-found]')!;
  box.scrollIntoView({ block: 'center' });
  box.querySelector('button')!.focus({ preventScroll: true });
  back.hidden = true;
});
document.addEventListener('mission:checked', (ev) => {
  const e = (ev as CustomEvent<Checked>).detail;
  last = e;
  if (e.reset) {
    done.clear();
    now = 1;
    say('');
    show();
  }
  check(e);
});

try {
  const old = JSON.parse(sessionStorage.getItem(key) ?? 'null') as { now: number; done: number[] } | null;
  if (old && old.now >= 1 && old.now <= steps.length) {
    now = old.now;
    old.done.forEach((n) => done.add(n));
  }
} catch {
  /* Damaged storage means a fresh start. */
}
show();
