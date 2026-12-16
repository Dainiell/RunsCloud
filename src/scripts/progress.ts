/** Progress lives in this browser only. Nothing is sent anywhere. */
export type Progress = { done: Record<string, string>; steps: Record<string, string[]>; path: 'azure' | 'aws' | null };
const KEY = 'runscloud:progress:1';
/** The key from before the app was renamed. Read once, so nobody loses finished work. */
const OLD = 'runbook:progress:1';
const empty = (): Progress => ({ done: {}, steps: {}, path: null });

/** Accept only the shape we wrote, because a file or a browser extension can contain anything. */
export function parse(text: string | null): Progress | null {
  try {
    const x = JSON.parse(text ?? '') as Partial<Progress> | null;
    if (!x || typeof x !== 'object' || typeof x.done !== 'object' || typeof x.steps !== 'object' || !x.done || !x.steps) return null;
    const id = /^[a-z0-9/-]{1,60}$/;
    const done = Object.entries(x.done).filter(([k, v]) => id.test(k) && typeof v === 'string' && !isNaN(Date.parse(v)));
    const steps = Object.entries(x.steps).filter(([k, v]) => id.test(k) && Array.isArray(v)).map(([k, v]) => [k, (v as unknown[]).filter((s): s is string => typeof s === 'string' && id.test(s))]);
    return { done: Object.fromEntries(done), steps: Object.fromEntries(steps), path: x.path === 'azure' || x.path === 'aws' ? x.path : null };
  } catch {
    return null;
  }
}
export function load(): Progress {
  try {
    return parse(localStorage.getItem(KEY)) ?? parse(localStorage.getItem(OLD)) ?? empty();
  } catch {
    return empty();
  }
}
/** Returns false when the browser refuses to store it, for example in a private window. */
export function save(p: Progress): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
export function finish(id: string, yes = true): boolean {
  const p = load();
  if (yes) p.done[id] ??= new Date().toISOString();
  else delete p.done[id];
  return save(p);
}

/**
 * Work per day, in the learner's own time zone. The calendar covers this week and the three before it, Monday first.
 * A streak lasts until the end of the day after the last finished piece of work.
 */
export function activity(done: Progress['done'], now = new Date()): { streak: number; today: number; active: number; days: (number | null)[] } {
  const day = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const back = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
  const per = new Map<string, number>();
  for (const at of Object.values(done)) per.set(day(new Date(at)), (per.get(day(new Date(at))) ?? 0) + 1);
  const on = (n: number) => per.get(day(back(n))) ?? 0;
  let streak = 0;
  for (let n = on(0) ? 0 : 1; on(n); n++) streak++;
  const start = ((now.getDay() + 6) % 7) + 21;
  const days = Array.from({ length: 28 }, (_, i) => (i > start ? null : on(start - i)));
  return { streak, today: on(0), active: days.filter(Boolean).length, days };
}

/** Mark finished work on lists, and point "continue" buttons at the next open item. */
export function paint(root: ParentNode = document): void {
  const { done, steps } = load();
  for (const el of root.querySelectorAll<HTMLElement>('[data-state-of]')) {
    const id = el.dataset['stateOf']!;
    if (done[id]) {
      el.textContent = 'Done';
      el.className = 'state state--done';
    } else if (steps[id]?.length && el.closest('.work')) el.textContent = 'Started';
  }
  // In a course, one row says where to go now.
  const open = root.querySelector<HTMLElement>('.modules [data-state-of]:not(.state--done)');
  if (open) {
    open.closest('.work')!.classList.add('is-next');
    if (open.textContent === 'Open') open.textContent = Object.keys(done).length ? 'Next' : 'Start here';
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-done-of]')) {
    const yes = !!done[el.dataset['doneOf']!];
    el.classList.toggle('is-done', yes);
    el.querySelector('[data-done-text]')!.textContent = yes ? ', learned' : '';
  }
  // The route on the home page: fill finished stops and mark the first one that is still open.
  const stops = [...root.querySelectorAll<HTMLElement>('[data-stop]')];
  const ids = stops.map((s) => s.dataset['stop']!.split(' '));
  if (ids.flat().some((i) => done[i])) {
    const here = ids.findIndex((list) => list.some((i) => !done[i]));
    stops.forEach((s, n) => {
      const yes = ids[n]!.every((i) => done[i]);
      s.classList.toggle('is-done', yes);
      s.classList.toggle('is-here', n === here);
      s.querySelector('small')!.textContent = n === here ? 'You are here' : yes ? 'Done' : `${ids[n]!.filter((i) => done[i]).length} of ${ids[n]!.length}`;
    });
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-count]')) {
    const ids = el.dataset['count']!.split(' ').filter(Boolean);
    el.textContent = `${ids.filter((i) => done[i]).length} of ${ids.length}`;
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-percent]')) {
    const ids = el.dataset['percent']!.split(' ');
    el.textContent = `${Math.round((100 * ids.filter((i) => done[i]).length) / ids.length)}%`;
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-share]')) {
    const ids = el.dataset['share']!.split(' ').filter(Boolean);
    el.style.setProperty('--share', `${(100 * ids.filter((i) => done[i]).length) / (ids.length || 1)}%`);
  }
  for (const el of root.querySelectorAll<HTMLAnchorElement>('[data-next]')) {
    const items = JSON.parse(el.dataset['next']!) as { id: string; href: string; name?: string; where?: string }[];
    const next = items.find((i) => !done[i.id]);
    if (!items.some((i) => done[i.id])) continue;
    if (next) el.href = next.href;
    const box = el.closest('[data-next-box]');
    if (box && next?.name) {
      box.querySelector('[data-next-name]')!.textContent = next.name;
      box.querySelector('[data-next-where]')!.textContent = next.where ?? '';
    }
    el.textContent = (el.textContent ?? '').replace(/^Start(?: with task 1)?/, next ? 'Continue' : 'Review');
  }
}

/** Combine two copies, so loading an old one never removes newer work. */
export function merge(now: Progress, added: Progress): Progress {
  const steps = { ...added.steps };
  for (const [k, v] of Object.entries(now.steps)) steps[k] = [...new Set([...(steps[k] ?? []), ...v])];
  return { done: { ...added.done, ...now.done }, steps, path: now.path ?? added.path };
}
