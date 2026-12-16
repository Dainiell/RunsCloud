/** Opens a topic over the roadmap, so the learner keeps their place. Without JavaScript the links open the topic page. */
import { finish, load, paint } from './progress';

const sheet = document.querySelector<HTMLDialogElement>('#lesson');
const box = sheet?.querySelector<HTMLElement>('[data-lesson-box]');

const buttons = (root: ParentNode) => {
  const { done } = load();
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-learned]')) {
    const yes = !!done[b.dataset['learned']!];
    b.setAttribute('aria-pressed', String(yes));
    b.textContent = yes ? 'Learned. Undo' : 'I can explain this';
    b.classList.toggle('btn--main', !yes);
  }
};

async function show(href: string) {
  try {
    const r = await fetch(href);
    if (!r.ok) throw new Error(String(r.status));
    const lesson = new DOMParser().parseFromString(await r.text(), 'text/html').querySelector<HTMLElement>('[data-lesson]');
    if (!lesson || !sheet || !box) throw new Error('no lesson');
    const name = sheet.querySelector<HTMLElement>('h2')!;
    name.textContent = lesson.dataset['name']!;
    buttons(lesson);
    box.replaceChildren(document.adoptNode(lesson));
    if (!sheet.open) sheet.showModal();
    lesson.scrollTop = 0;
    name.focus();
  } catch {
    location.href = href;
  }
}

document.addEventListener('click', (e) => {
  const el = e.target as Element;
  const learned = el.closest<HTMLButtonElement>('[data-learned]');
  if (learned) {
    finish(learned.dataset['learned']!, learned.getAttribute('aria-pressed') !== 'true');
    buttons(document);
    paint();
    return;
  }
  const a = el.closest<HTMLAnchorElement>('[data-open-lesson]');
  if (a && sheet && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    e.preventDefault();
    void show(a.href);
  } else if (e.target === sheet) sheet?.close();
});
buttons(document);
