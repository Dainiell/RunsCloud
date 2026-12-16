/** Plays the replays, and opens an explanation beside the practice server instead of leaving the page. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

for (const box of document.querySelectorAll<HTMLElement>('[data-replay]')) {
  const steps = [...box.querySelectorAll<HTMLElement>('li')];
  const list = box.querySelector('ol')!;
  const play = box.querySelector<HTMLButtonElement>('[data-play]')!;
  const next = box.querySelector<HTMLButtonElement>('[data-next-step]')!;
  const at = box.querySelector('[data-at]')!;
  const lines = steps.map((s) => s.querySelector<HTMLElement>('[data-line]')!);
  const texts = lines.map((l) => l.textContent ?? '');
  let shown = steps.length; // Everything is visible until somebody presses Play.
  let run = 0; // Each start or stop gets a new number, so an old loop ends by itself.

  const draw = () => {
    steps.forEach((s, i) => s.classList.toggle('later', i >= shown));
    lines.forEach((l, i) => (l.textContent = texts[i]!));
    at.textContent = `Step ${Math.max(1, shown)} of ${steps.length}`;
    next.disabled = shown === steps.length;
  };
  const stop = () => {
    run++;
    play.textContent = shown === steps.length ? 'Play again' : 'Continue';
    draw();
  };
  const follow = (s: HTMLElement) => list.scrollTo({ top: s.offsetTop + s.offsetHeight - list.clientHeight, behavior: 'instant' });
  play.addEventListener('click', async () => {
    if (play.textContent === 'Pause') return stop();
    const mine = ++run;
    if (shown === steps.length) shown = 0;
    play.textContent = 'Pause';
    while (shown < steps.length) {
      const i = shown++;
      const out = steps[i]!.querySelector<HTMLElement>('[data-out]');
      draw();
      follow(steps[i]!);
      if (!calm.matches) {
        out?.classList.add('later');
        lines[i]!.textContent = '';
        await wait(700);
        for (let n = 1; n <= texts[i]!.length && mine === run; n++) {
          lines[i]!.textContent = texts[i]!.slice(0, n);
          await wait(Math.min(40, 1400 / texts[i]!.length));
        }
        out?.classList.remove('later');
      }
      if (mine !== run) return;
      await wait(1200 + 45 * (steps[i]!.querySelector('p')!.textContent ?? '').length);
      if (mine !== run) return;
    }
    stop();
  });
  next.addEventListener('click', () => {
    shown = Math.min(steps.length, shown + 1);
    stop();
    follow(steps[shown - 1]!);
  });
  box.closest('dialog')?.addEventListener('close', stop);
  next.disabled = true;
}

for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-explain]')) {
  const d = document.getElementById(a.dataset['explain']!) as HTMLDialogElement | null;
  if (!d) continue;
  a.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    d.showModal();
    d.querySelector('.explain')!.scrollTop = 0;
  });
  d.addEventListener('click', (e) => {
    if (e.target === d) d.close();
  });
}
