import { cheer, still } from './cheer';
import { load, paint, save } from './progress';
import { reveal } from './stage';

const $ = <T extends Element>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const all = <T extends Element>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
paint();

// Appearance: light, dark, or the same as the device
const html = document.documentElement;
const device = matchMedia('(prefers-color-scheme: dark)');
const looks = all<HTMLInputElement>('input[name="look"]');
const tell = () => {
  const look = html.dataset['look'] ?? 'light';
  for (const i of looks) i.checked = i.value === look;
  $('[data-look-now]')!.textContent = looks.find((i) => i.checked)!.nextElementSibling!.nextElementSibling!.textContent;
};
const wear = () => {
  const look = html.dataset['look'];
  html.dataset['mode'] = look === 'dark' || (look === 'auto' && device.matches) ? 'dark' : 'light';
};
let swap: ViewTransition | undefined;
tell();
device.addEventListener('change', wear);
for (const i of looks)
  i.addEventListener('change', () => {
    const was = html.dataset['mode'];
    html.dataset['look'] = i.value;
    try {
      localStorage.setItem('runscloud:mode', i.value);
    } catch {
      /* The choice lasts until the page closes. */
    }
    tell();
    const will = i.value === 'dark' || (i.value === 'auto' && device.matches) ? 'dark' : 'light';
    if (will === was || still() || !document.startViewTransition) return wear();
    // The new colours grow out of the card that was chosen.
    const r = i.closest('label')!.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    html.dataset['swap'] = '';
    const t = (swap = document.startViewTransition(wear));
    t.ready
      .then(() => html.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px at ${x}px ${y}px)`] }, { duration: 480, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' }))
      .catch(() => {});
    t.finished.catch(() => {}).finally(() => {
      // A newer choice may be playing already. It removes the mark itself.
      if (t === swap) delete html.dataset['swap'];
    });
  });

// Copy buttons
for (const b of all<HTMLButtonElement>('[data-copy]'))
  b.addEventListener('click', async () => {
    const code = b.previousElementSibling!;
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      b.textContent = 'Copied';
      b.classList.add('is-copied');
    } catch {
      b.textContent = 'Selected';
      getSelection()?.selectAllChildren(code);
    }
    setTimeout(() => {
      b.textContent = 'Copy';
      b.classList.remove('is-copied');
    }, 2000);
  });

// Hints appear one at a time
for (const box of all('[data-hints]')) {
  const hints = all<HTMLElement>('[data-hint]', box);
  const more = $<HTMLButtonElement>('[data-more]', box)!;
  let shown = 0;
  hints.forEach((h) => (h.hidden = true));
  more.addEventListener('click', () => {
    hints[shown++]!.hidden = false;
    more.hidden = shown === hints.length;
    more.textContent = 'Show the next hint';
  });
}

// Tabs, with the choice in the address so a link or reload keeps it
for (const list of all<HTMLElement>('[role="tablist"]')) {
  const tabs = all<HTMLButtonElement>('[role="tab"]', list);
  const pick = (t: HTMLButtonElement) => {
    for (const x of tabs) {
      x.setAttribute('aria-selected', String(x === t));
      x.tabIndex = x === t ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')!)!.hidden = x !== t;
    }
  };
  const go = (t: HTMLButtonElement) => {
    pick(t);
    const u = new URL(location.href);
    u.searchParams.set('with', t.dataset['tab']!);
    history.replaceState(null, '', u);
  };
  const want = new URLSearchParams(location.search).get('with');
  // The page may have chosen a tab already, for example the level to continue with.
  pick((list.hasAttribute('data-levels') ? undefined : tabs.find((t) => t.dataset['tab'] === want)) ?? tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0]!);
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => go(t));
    t.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const next = tabs[(to + tabs.length) % tabs.length]!;
      go(next);
      next.focus();
    });
  });
}

// Lab checklist
const lab = $<HTMLElement>('[data-lab]');
if (lab) {
  const id = lab.dataset['lab']!;
  const boxes = all<HTMLInputElement>('input[data-step]', lab);
  const left = $('[data-lab-left]', lab)!;
  const now = $('[data-lab-now]', lab)!;
  const bar = $<HTMLElement>('[data-lab-bar]', lab)!;
  const subs = all<HTMLDetailsElement>('[data-sub]', lab);
  const doneSubs = new Set<string>();
  const name = (s: HTMLElement) => s.dataset['sub']!;
  const openOnly = (s: HTMLDetailsElement | undefined, among: HTMLDetailsElement[]) => among.forEach((x) => (x.open = x === s));
  const part = (s: HTMLElement) => subs.filter((x) => x.parentElement === s.parentElement);
  const resume = $<HTMLButtonElement>('[data-resume]', lab)!;
  const show = () => {
    const open = new Set(boxes.filter((b) => !b.checked).map((b) => b.dataset['step']!));
    for (const s of subs) {
      const yes = doneSubs.has(name(s));
      s.classList.toggle('is-done', yes);
      $('[data-word]', s)!.textContent = yes ? ', done' : '';
      if (name(s).startsWith('setup-') && !yes) open.add('setup');
    }
    const ticked = boxes.filter((b) => b.checked).length;
    const some = doneSubs.size + ticked > 0;
    now.textContent = `${ticked} of ${boxes.length} parts done`;
    bar.style.setProperty('--share', `${(100 * ticked) / boxes.length}%`);
    resume.textContent = some ? 'Continue where you stopped' : 'Start the first step';
    for (const a of all<HTMLElement>('[data-needs]', lab)) a.dataset['ok'] = String(a.dataset['needs']!.split(' ').every((s) => !open.has(s)));
    left.textContent = ticked < boxes.length ? `${ticked} of ${boxes.length} parts done.` : 'Every part is done. This lab counts as finished.';
  };
  const had = new Set(load().steps[id] ?? []);
  for (const b of boxes) {
    b.checked = had.has(b.dataset['step']!);
    b.addEventListener('change', () => {
      const p = load();
      const before = !!p.done[`azure/${id}`];
      const ticked = boxes.filter((x) => x.checked).map((x) => x.dataset['step']!);
      p.steps[id] = [...ticked, ...doneSubs];
      if (ticked.length === boxes.length) p.done[`azure/${id}`] ??= new Date().toISOString();
      else delete p.done[`azure/${id}`];
      const kept = save(p);
      show();
      if (ticked.length === boxes.length && !before) cheer(b);
      if (!kept) left.textContent = 'Your browser blocked storage, so this progress is lost when you close the page.';
    });
  }
  for (const s of subs) {
    if (had.has(name(s))) doneSubs.add(name(s));
    $('[data-sub-done]', s)!.addEventListener('click', () => {
      doneSubs.add(name(s));
      const list = part(s);
      const next = list.find((x) => !doneSubs.has(name(x)));
      openOnly(next, list);
      const box = boxes.find((b) => b.dataset['step'] === s.parentElement!.dataset['part']);
      if (!next && box) box.checked = true;
      // Any box saves everything, so one event is enough.
      (box ?? boxes[0]!).dispatchEvent(new Event('change'));
      const to = next ? $<HTMLElement>('summary', next)! : (box ?? $<HTMLElement>('summary', s)!);
      to.focus({ preventScroll: true });
      (next ?? to).scrollIntoView({ block: 'nearest' });
    });
  }
  for (const list of all('.steps', lab)) {
    const own = subs.filter((s) => s.parentElement === list);
    openOnly(own.find((s) => !doneSubs.has(name(s))), own);
  }
  // Small ticks for the clicks inside a portal step, so nobody loses the place between two windows.
  const small = all<HTMLInputElement>('input[data-do]', lab);
  const was = new Set(load().steps[`do/${id}`] ?? []);
  for (const i of small) {
    i.checked = was.has(i.dataset['do']!);
    i.addEventListener('change', () => {
      const p = load();
      p.steps[`do/${id}`] = small.filter((x) => x.checked).map((x) => x.dataset['do']!);
      save(p);
    });
  }
  // The list of parts follows the reader.
  const parts = all<HTMLAnchorElement>('.lab__nav a', lab);
  const watch = new IntersectionObserver(
    (seen) => {
      for (const s of seen) if (s.isIntersecting) for (const a of parts) a.hash === `#${s.target.id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    },
    { rootMargin: '-25% 0px -70%' },
  );
  for (const a of parts) watch.observe(document.querySelector(a.hash)!);
  resume.addEventListener('click', () => {
    const at = all<HTMLElement>('[data-sub], input[data-step]', lab).find((x) => {
      if (x instanceof HTMLInputElement) return !x.checked;
      const box = boxes.find((b) => b.dataset['step'] === x.parentElement!.dataset['part']);
      return !doneSubs.has(name(x)) && !box?.checked;
    });
    if (!at) {
      const end = document.getElementById('evidence')!;
      reveal(end);
      return end.scrollIntoView();
    }
    reveal(at);
    const tab = at.closest('[role="tabpanel"]')?.getAttribute('aria-labelledby');
    if (tab) document.getElementById(tab)!.click();
    if (at instanceof HTMLDetailsElement) openOnly(at, part(at));
    (at.closest('.lab-step') ?? at.closest('section')!).scrollIntoView({ block: 'start' });
    (at instanceof HTMLDetailsElement ? $<HTMLElement>('summary', at)! : at).focus({ preventScroll: true });
  });
  show();
}

// Search, loaded on first use
type Hit = { url: string; excerpt: string; meta: { title?: string } };
type Engine = { debouncedSearch: (q: string) => Promise<{ results: { data: () => Promise<Hit> }[] } | null> };
const dialog = $<HTMLDialogElement>('.search')!;
const field = $<HTMLInputElement>('input', dialog)!;
const note = $('p', dialog)!;
const list = $('ul', dialog)!;
let engine: Promise<Engine | null> | undefined;
const open = () => {
  if (!dialog.open) dialog.showModal();
  field.select();
  const at = '/pagefind/pagefind.js';
  engine ??= (import(/* @vite-ignore */ at) as Promise<Engine>).catch(() => {
    engine = undefined;
    note.textContent = 'Search could not load. Check your connection, then open it again.';
    return null;
  });
};
$('[data-search]')!.addEventListener('click', open);
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault();
    open();
  }
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) dialog.close();
});
dialog.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const stops: HTMLElement[] = [field, ...all<HTMLElement>('a', list)];
  const to = stops[stops.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)];
  if (!to) return;
  e.preventDefault();
  to.focus();
});
field.addEventListener('keydown', (e) => {
  // Enter would submit the form and close the dialog. Go to the first result instead.
  if (e.key !== 'Enter') return;
  e.preventDefault();
  $<HTMLAnchorElement>('a', list)?.click();
});
field.addEventListener('input', async () => {
  const term = field.value.trim();
  if (!term) {
    list.replaceChildren();
    note.textContent = 'Type to search missions, labs and skills.';
    return;
  }
  const found = await (await engine)?.debouncedSearch(term);
  if (!found || field.value.trim() !== term) return;
  const hits = await Promise.all(found.results.slice(0, 8).map((r) => r.data()));
  note.textContent = hits.length ? `${found.results.length} found` : `Nothing matches "${term}". Try one word, such as disk or identity.`;
  list.replaceChildren(
    ...hits.map((h) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      const s = document.createElement('span');
      a.href = h.url;
      a.textContent = h.meta.title ?? h.url;
      s.innerHTML = h.excerpt; // Built by Pagefind from this site's own pages, already escaped.
      a.append(s);
      li.append(a);
      return li;
    }),
  );
});
