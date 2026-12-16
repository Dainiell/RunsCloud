import { Machine } from '../sim/machine';
import { missions } from '../sim/missions';
import { Incomplete, Shell } from '../sim/shell';
import { finish } from './progress';

type Step = { run: string } | { save: string; path: string; user: string };

/** Connect one terminal element to a fresh practice machine. */
function attach(root: HTMLElement): void {
  const mission = missions.find((m) => m.id === root.dataset['mission'])!;
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const log = q('.term__log');
  const form = q<HTMLFormElement>('.term__line');
  const input = q<HTMLInputElement>('.term__line input');
  const label = q('.term__line label');
  const editor = q('.term__edit');
  const text = q<HTMLTextAreaElement>('textarea');
  const editNote = q('[data-edit-note]');
  const intro = log.innerHTML;
  const key = `runbook:machine:${mission.id}`;

  let sh!: Shell;
  let steps: Step[] = [];
  let buffer = '';
  let at = 0;
  let editing: { path: string; user: string } | null = null;

  const boot = () => {
    const m = new Machine();
    mission.setup(m);
    sh = new Shell(m);
    steps = [];
    buffer = '';
    at = 0;
  };
  const remember = () => {
    try {
      sessionStorage.setItem(key, JSON.stringify(steps.slice(0, 400)));
    } catch {
      /* Storage is full or blocked. The machine still works until the page closes. */
    }
  };
  const print = (value: string, kind = '') => {
    if (!value) return;
    const pre = document.createElement('pre');
    if (kind) pre.className = kind;
    pre.textContent = value.replace(/\n$/, '');
    log.append(pre);
    while (log.childElementCount > 600) log.firstElementChild!.remove();
  };
  const echo = (prompt: string, line: string) => {
    const pre = document.createElement('pre');
    pre.className = 'in';
    const p = document.createElement('span');
    p.textContent = `${prompt} `;
    pre.append(p, line);
    log.append(pre);
  };
  const refresh = () => {
    label.textContent = buffer ? '> ' : sh.prompt;
    log.scrollTop = log.scrollHeight;
  };
  const grade = () => {
    const results = mission.checks.map((c) => {
      try {
        return c.test(sh.m, sh);
      } catch {
        return false;
      }
    });
    document.dispatchEvent(new CustomEvent('mission:checked', { detail: { id: mission.id, results } }));
    if (results.every(Boolean)) finish(`linux/${mission.id}`);
  };
  const openEditor = (path: string, user: string) => {
    editing = { path, user };
    text.value = sh.m.read(path);
    text.setAttribute('aria-label', `Contents of ${path}`);
    editNote.textContent = path;
    log.hidden = form.hidden = true;
    editor.hidden = false;
    text.focus();
    text.setSelectionRange(0, 0);
  };
  const closeEditor = () => {
    editing = null;
    editor.hidden = true;
    log.hidden = form.hidden = false;
    refresh();
    input.focus();
  };
  const submit = (line: string, quiet = false) => {
    if (!quiet) echo(buffer ? '> ' : sh.prompt, line);
    const whole = buffer ? `${buffer}\n${line}` : line;
    try {
      const r = sh.run(whole);
      buffer = '';
      if (whole.trim()) steps.push({ run: whole });
      if (!quiet) {
        print(r.out);
        print(r.err, r.code ? 'err' : ''); // Some commands report success on stderr.
      }
      const ask = sh.request;
      if (ask?.kind === 'clear') log.replaceChildren();
      if (ask?.kind === 'edit' && !quiet) openEditor(ask.path, ask.user);
    } catch (e) {
      if (e instanceof Incomplete) buffer = whole;
      else {
        buffer = '';
        print(`The practice terminal could not run that: ${(e as Error).message}`, 'err');
      }
    }
    at = sh.history.length;
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const line = input.value;
    input.value = '';
    submit(line);
    remember();
    grade();
    if (!editing) refresh();
  });
  // A single-line field drops line breaks, so a pasted script is entered line by line.
  input.addEventListener('paste', (e) => {
    const pasted = e.clipboardData?.getData('text').replace(/\r/g, '') ?? '';
    if (!pasted.includes('\n')) return;
    e.preventDefault();
    const parts = (input.value + pasted).split('\n');
    const last = parts.pop()!;
    for (const p of parts) if (!editing) submit(p);
    input.value = last;
    remember();
    grade();
    if (!editing) refresh();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && !e.shiftKey && input.value) {
      e.preventDefault();
      const options = sh.complete(input.value);
      const word = /\S*$/.exec(input.value)![0];
      if (options.length === 1) input.value = input.value.slice(0, -word.length || undefined) + options[0]!;
      else if (options.length) {
        let shared = options[0]!;
        while (!options.every((o) => o.startsWith(shared))) shared = shared.slice(0, -1);
        if (shared.length > word.length) input.value = input.value.slice(0, -word.length || undefined) + shared;
        else {
          echo(sh.prompt, input.value);
          print(options.slice(0, 60).join('  '));
          refresh();
        }
      }
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      at = Math.max(0, Math.min(sh.history.length, at + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = (sh.history[at] ?? '').split('\n')[0]!;
    } else if (e.ctrlKey && e.key === 'c' && input.selectionStart === input.selectionEnd && !getSelection()?.toString()) {
      e.preventDefault();
      echo(buffer ? '> ' : sh.prompt, `${input.value}^C`);
      buffer = input.value = '';
      refresh();
    } else if (e.ctrlKey && e.key === 'l') {
      e.preventDefault();
      log.replaceChildren();
    }
  });
  log.addEventListener('click', () => {
    if (!getSelection()?.toString()) input.focus({ preventScroll: true });
  });
  q('[data-save]').addEventListener('click', () => {
    const { path, user } = editing!;
    const body = text.value && !text.value.endsWith('\n') ? `${text.value}\n` : text.value;
    const error = sh.writeFor(path, body, false, user);
    if (error) {
      editNote.textContent = `Not saved. ${error}`;
      return;
    }
    steps.push({ save: body, path, user });
    print(`Saved ${path}`, 'note');
    remember();
    closeEditor();
    grade();
  });
  q('[data-close]').addEventListener('click', closeEditor);
  q('[data-reset]').addEventListener('click', () => {
    boot();
    remember();
    log.innerHTML = intro;
    if (!editor.hidden) closeEditor();
    input.value = '';
    refresh();
    grade();
    input.focus();
  });

  boot();
  try {
    // Run the same commands again, so a reload does not lose the work.
    const old = JSON.parse(sessionStorage.getItem(key) ?? '[]') as Step[];
    for (const s of old) {
      if ('run' in s) submit(s.run, true);
      else {
        sh.writeFor(s.path, s.save, false, s.user);
        steps.push(s);
      }
    }
    if (old.length) print(`Your earlier ${old.length === 1 ? 'command was' : `${old.length} commands were`} run again. Reset starts over.`, 'note');
  } catch {
    boot();
  }
  input.disabled = false;
  input.placeholder = '';
  refresh();
  // The page's own script may run after this one, so report the first result once every script is ready.
  if (document.readyState === 'complete') grade();
  else addEventListener('DOMContentLoaded', grade, { once: true });
}

document.querySelectorAll<HTMLElement>('.term[data-mission]').forEach(attach);
