import { load, save } from './progress';

/** Moves between the five parts of a task. The address holds the part, so the back button and links work. */
const root = document.querySelector<HTMLElement>('[data-stages]');
const id = root?.dataset['stages'] ?? '';
const stages = root ? [...root.querySelectorAll<HTMLElement>('[data-stage]')] : [];
const links = root ? [...root.querySelectorAll<HTMLElement>('[data-stage-link]')] : [];
const find = (hash: string) => (hash ? document.getElementById(decodeURIComponent(hash)) : null);
const stageOf = (el: Element | null) => el?.closest<HTMLElement>('[data-stage]') ?? null;

const mark = () => {
  const p = load();
  const seen = new Set(p.steps[id] ?? []);
  if (p.done[id]) seen.add('practice');
  for (const a of links) {
    const yes = seen.has(a.dataset['stageLink']!);
    a.classList.toggle('is-done', yes);
    a.querySelector('[data-word]')!.textContent = yes ? ', done' : '';
  }
};
/** Remember that a part is finished. */
export const tick = (part: string) => {
  if (!root) return;
  const p = load();
  p.steps[id] = [...new Set([...(p.steps[id] ?? []), part])];
  save(p);
  mark();
};
const open = (s: HTMLElement) => {
  for (const x of stages) x.classList.toggle('is-on', x === s);
  for (const a of links) {
    if (a.dataset['stageLink'] === s.id) a.setAttribute('aria-current', 'step');
    else a.removeAttribute('aria-current');
  }
  try {
    sessionStorage.setItem(`runscloud:stage:${id}`, s.id);
  } catch {
    /* Without storage, the address still holds the part. */
  }
  if (s.id === 'recap' && load().done[id]) tick('recap');
  else mark();
};
/** Open the part that holds this element, so a script can scroll to it. */
export const reveal = (el: Element) => {
  const s = stageOf(el);
  if (!s || s.classList.contains('is-on')) return;
  history.pushState(null, '', `#${s.id}`);
  open(s);
};
const follow = () => {
  const el = find(location.hash.slice(1)) ?? stages[0]!;
  const s = stageOf(el);
  if (!s) return;
  open(s);
  if (el !== s) return el.scrollIntoView();
  root!.scrollIntoView();
  s.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
};

if (root) {
  addEventListener('hashchange', follow);
  root.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) return;
    if (a.dataset['done']) tick(a.dataset['done']);
    // The same address again fires no event, but the learner still wants to go there.
    if (a.hash === location.hash) {
      e.preventDefault();
      follow();
    }
  });
  document.addEventListener('mission:checked', () => queueMicrotask(mark));
  root.addEventListener('change', () => queueMicrotask(mark));
  const now = stages.find((s) => s.classList.contains('is-on'));
  if (now) open(now);
}
