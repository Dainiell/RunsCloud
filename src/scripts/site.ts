import { load, paint, save } from './progress';

const $ = <T extends Element>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const all = <T extends Element>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
paint();

// Colour mode
const html = document.documentElement;
const theme = $<HTMLButtonElement>('[data-theme]')!;
const name = () => (theme.textContent = html.dataset['mode'] === 'dark' ? 'Light mode' : 'Dark mode');
name();
theme.addEventListener('click', () => {
  const mode = html.dataset['mode'] === 'dark' ? 'light' : 'dark';
  html.dataset['mode'] = mode;
  try {
    localStorage.setItem('runbook:mode:2', mode);
  } catch {
    /* The choice lasts until the page closes. */
  }
  name();
});

// Copy buttons
for (const b of all<HTMLButtonElement>('[data-copy]'))
  b.addEventListener('click', async () => {
    const code = b.previousElementSibling!;
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      b.textContent = 'Copied';
    } catch {
      b.textContent = 'Selected';
      getSelection()?.selectAllChildren(code);
    }
    setTimeout(() => (b.textContent = 'Copy'), 2000);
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
  pick(tabs.find((t) => t.dataset['tab'] === want) ?? tabs[0]!);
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
  const show = () => {
    const open = new Set(boxes.filter((b) => !b.checked).map((b) => b.dataset['step']!));
    for (const a of all<HTMLElement>('[data-needs]', lab)) a.dataset['ok'] = String(a.dataset['needs']!.split(' ').every((s) => !open.has(s)));
    left.textContent = open.size ? `${boxes.length - open.size} of ${boxes.length} parts done.` : 'Every part is done. This lab counts as finished.';
  };
  const had = new Set(load().steps[id] ?? []);
  for (const b of boxes) {
    b.checked = had.has(b.dataset['step']!);
    b.addEventListener('change', () => {
      const p = load();
      p.steps[id] = boxes.filter((x) => x.checked).map((x) => x.dataset['step']!);
      if (p.steps[id].length === boxes.length) p.done[`azure/${id}`] ??= new Date().toISOString();
      else delete p.done[`azure/${id}`];
      const kept = save(p);
      show();
      if (!kept) left.textContent = 'Your browser blocked storage, so this progress is lost when you close the page.';
    });
  }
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
