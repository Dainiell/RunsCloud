/** A small Git for the practice machine: snapshots, branches, merge, revert and push. */
import type { DirNode, Machine } from './machine';
import { bad, ok, type Ctx, type Result } from './shell';

export type Commit = { hash: string; parents: string[]; msg: string; author: string; at: number; tree: Record<string, string> };
export type Repo = { commits: Map<string, Commit>; branches: Record<string, string>; head: string; index: Record<string, string>; remote?: Record<string, string> };

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (t: number) => {
  const d = new Date(t);
  return `${DAY[d.getUTCDay()]} ${MON[d.getUTCMonth()]} ${d.getUTCDate()} ${d.toISOString().slice(11, 19)} ${d.getUTCFullYear()} +0000`;
};
/** Not real SHA-1, only stable and well spread. */
const hash = (s: string) => {
  let out = '';
  for (let k = 0; out.length < 40; k++) {
    let h = 2166136261 ^ (k * 7919);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    out += ((h ^ (h >>> 13)) >>> 0).toString(16).padStart(8, '0');
  }
  return out;
};

type Op = { k: ' ' | '-' | '+'; text: string };
const split = (s: string) => {
  const l = s.split('\n');
  if (l[l.length - 1] === '') l.pop();
  return l;
};
/** Line difference by longest common subsequence. */
export function lineDiff(a: string, b: string): Op[] {
  const [x, y] = [split(a), split(b)];
  const t = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) t[i]![j] = x[i] === y[j] ? t[i + 1]![j + 1]! + 1 : Math.max(t[i + 1]![j]!, t[i]![j + 1]!);
  const out: Op[] = [];
  let [i, j] = [0, 0];
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) (out.push({ k: ' ', text: x[i++]! }), j++);
    else if (i < x.length && (j >= y.length || t[i + 1]![j]! >= t[i]![j + 1]!)) out.push({ k: '-', text: x[i++]! });
    else out.push({ k: '+', text: y[j++]! });
  }
  return out;
}
function patch(name: string, a: string | undefined, b: string | undefined): string {
  const ops = lineDiff(a ?? '', b ?? '');
  const n = (s: string | undefined) => (s === undefined ? 0 : split(s).length);
  const span = (s: string | undefined) => (n(s) === 1 ? '1' : `${s === undefined ? 0 : 1},${n(s)}`);
  return `diff --git a/${name} b/${name}\n--- ${a === undefined ? '/dev/null' : 'a/' + name}\n+++ ${b === undefined ? '/dev/null' : 'b/' + name}\n@@ -${span(a)} +${span(b)} @@\n${ops.map((o) => o.k + o.text).join('\n')}\n`;
}
const names = (...t: Record<string, string>[]) => [...new Set(t.flatMap((x) => Object.keys(x)))].sort();
const diffTree = (a: Record<string, string>, b: Record<string, string>, only: string[] = []) =>
  names(a, b).filter((f) => a[f] !== b[f] && (!only.length || only.includes(f))).map((f) => patch(f, a[f], b[f])).join('');

export const headHash = (r: Repo) => r.branches[r.head];
export const headTree = (r: Repo) => r.commits.get(headHash(r) ?? '')?.tree ?? {};
export function history(r: Repo, from = headHash(r)): Commit[] {
  const seen = new Set<string>();
  const queue = from ? [from] : [];
  while (queue.length) {
    const h = queue.pop()!;
    if (seen.has(h)) continue;
    seen.add(h);
    queue.push(...(r.commits.get(h)?.parents ?? []));
  }
  return [...seen].map((h) => r.commits.get(h)!).sort((a, b) => b.at - a.at);
}
export function workTree(m: Machine, root: string): Record<string, string> {
  const out: Record<string, string> = {};
  const go = (d: DirNode, p: string) => {
    for (const [k, n] of d.kids) {
      if (k === '.git') continue;
      if (n.t === 'd') go(n, `${p}${k}/`);
      else if (n.t === 'f') out[p + k] = n.data;
    }
  };
  const d = m.get(root);
  if (d?.t === 'd') go(d, '');
  return out;
}
const ignored = (tree: Record<string, string>, file: string) =>
  split(tree['.gitignore'] ?? '').some((raw) => {
    const p = raw.trim();
    if (!p || p.startsWith('#')) return false;
    const rx = new RegExp('^' + p.replace(/^\//, '').replace(/\/$/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]') + '$');
    return file.split('/').some((part, i, all) => rx.test(part) || rx.test(all.slice(0, i + 1).join('/')));
  });
export function commit(m: Machine, r: Repo, msg: string, tree: Record<string, string>, parents: string[], author = 'ops <ops@company.example>'): Commit {
  const last = Math.max(0, ...[...r.commits.values()].map((c) => c.at));
  const c: Commit = { msg, author, parents, tree: { ...tree }, at: Math.max(m.now, last + 1000), hash: '' };
  c.hash = hash(JSON.stringify(c) + r.commits.size);
  r.commits.set(c.hash, c);
  r.branches[r.head] = c.hash;
  return c;
}
/** Create a repository with history. Each entry replaces the files that it names. */
export function seedRepo(m: Machine, root: string, owner: string, log: { msg: string; author: string; daysAgo: number; files: Record<string, string> }[]): Repo {
  m.mkdirp(root, { owner, group: owner });
  m.mkdirp(`${root}/.git`, { owner, group: owner });
  const r: Repo = { commits: new Map(), branches: {}, head: 'main', index: {} };
  m.repos.set(root, r);
  const now = m.now;
  for (const l of log) {
    m.now = now - l.daysAgo * 864e5;
    const tree = { ...headTree(r), ...l.files };
    commit(m, r, l.msg, tree, headHash(r) ? [headHash(r)!] : [], l.author);
    r.index = tree;
    for (const [f, text] of Object.entries(l.files)) m.write(`${root}/${f}`, text, { owner, group: owner });
  }
  m.now = now;
  r.remote = { main: headHash(r)! };
  return r;
}
export const clean = (m: Machine, root: string) => {
  const r = m.repos.get(root);
  if (!r) return false;
  const w = workTree(m, root);
  return names(headTree(r), r.index).every((f) => headTree(r)[f] === r.index[f]) && names(w, r.index).every((f) => w[f] === r.index[f] || (!(f in r.index) && ignored(w, f)));
};

export function git(args: string[], c: Ctx): Result {
  const { m } = c;
  const fatal = (s: string) => bad(`fatal: ${s}`, 128);
  const [verb, ...a] = args;
  if (!verb || verb === 'help' || verb === '--help') return ok('Git on this machine supports: status, add, commit, log, show, diff, branch, switch, checkout, merge, revert, restore, rm, push, init\n');
  if (verb === '--version' || verb === 'version') return ok('git version 2.43.0 (practice)\n');
  if (verb === 'config') return ok();
  let root = c.cwd;
  if (verb === 'init') {
    if (!m.can(c.user, m.get(root)!, 2)) return fatal(`cannot mkdir .git: Permission denied`);
    if (m.repos.has(root)) return ok(`Reinitialized existing Git repository in ${root}/.git/\n`);
    const u = m.users.get(c.user)!;
    m.mkdirp(`${root}/.git`, { owner: c.user, group: u.group });
    m.repos.set(root, { commits: new Map(), branches: {}, head: 'main', index: {} });
    return ok(`Initialized empty Git repository in ${root}/.git/\n`);
  }
  while (!m.repos.has(root) && root !== '/') root = root.replace(/\/[^/]*$/, '') || '/';
  const r = m.repos.get(root);
  if (!r || !m.get(`${root}/.git`)) return fatal('not a git repository (or any of the parent directories): .git');
  if (!m.can(c.user, m.get(`${root}/.git`)!, 2) || (c.user === 'root' && m.get(root)!.owner !== 'root')) return fatal(`detected dubious ownership in repository at '${root}'. Run git as the owner, without sudo.`);

  const files = workTree(m, root);
  const rel = (p: string) => {
    const x = m.abs(p, c.cwd);
    return x === root ? '' : x.startsWith(root + '/') ? x.slice(root.length + 1) : null;
  };
  const pick = (p: string, all: string[]) => {
    const x = rel(p);
    return x === null ? [] : all.filter((f) => x === '' || f === x || f.startsWith(x + '/'));
  };
  const resolve = (ref: string): Commit | undefined => {
    const g = /^(.*?)((?:~\d*|\^)*)$/.exec(ref)!;
    const base = g[1] === 'HEAD' || g[1] === '' ? headHash(r) : (r.branches[g[1]!] ?? (/^[0-9a-f]{4,40}$/.test(g[1]!) ? [...r.commits.keys()].find((h) => h.startsWith(g[1]!)) : undefined));
    let x = base ? r.commits.get(base) : undefined;
    for (const s of g[2]!.match(/~\d*|\^/g) ?? []) for (let i = 0; i < (s === '^' ? 1 : Number(s.slice(1) || 1)); i++) x = x && r.commits.get(x.parents[0] ?? '');
    return x;
  };
  const checkout = (tree: Record<string, string>): string => {
    const from = headTree(r);
    for (const f of names(from, tree)) {
      if (from[f] === tree[f]) continue;
      if ((files[f] ?? undefined) !== from[f] || r.index[f] !== from[f]) return `error: Your local changes to the following files would be overwritten by checkout:\n\t${f}\nPlease commit your changes or stash them before you switch branches.\nAborting`;
    }
    for (const f of names(from, tree)) {
      if (from[f] === tree[f]) continue;
      if (tree[f] === undefined) {
        const [d, n] = m.parent(`${root}/${f}`);
        d?.kids.delete(n);
        delete r.index[f];
      } else {
        const own = m.get(root)!;
        m.write(`${root}/${f}`, tree[f]!, { owner: own.owner, group: own.group });
        r.index[f] = tree[f]!;
      }
    }
    return '';
  };
  const short = (h: string) => h.slice(0, 7);
  const flag = (...f: string[]) => a.some((x) => f.includes(x));
  const plain = a.filter((x) => !x.startsWith('-'));
  const full = (x: Commit) => `commit ${x.hash}\n${x.parents.length > 1 ? `Merge: ${x.parents.map(short).join(' ')}\n` : ''}Author: ${x.author}\nDate:   ${when(x.at)}\n\n${x.msg.split('\n').map((l) => '    ' + l).join('\n')}\n`;
  const summary = (x: Commit, before: Record<string, string>) => {
    const changed = names(before, x.tree).filter((f) => before[f] !== x.tree[f]);
    const ops = changed.flatMap((f) => lineDiff(before[f] ?? '', x.tree[f] ?? ''));
    const [p, n] = [ops.filter((o) => o.k === '+').length, ops.filter((o) => o.k === '-').length];
    return `[${r.head} ${short(x.hash)}] ${x.msg.split('\n')[0]}\n ${changed.length} file${changed.length === 1 ? '' : 's'} changed${p ? `, ${p} insertion${p === 1 ? '' : 's'}(+)` : ''}${n ? `, ${n} deletion${n === 1 ? '' : 's'}(-)` : ''}\n`;
  };

  switch (verb) {
    case 'status': {
      const h = headTree(r);
      const word = (o?: string, n?: string) => (o === undefined ? 'new file:   ' : n === undefined ? 'deleted:    ' : 'modified:   ');
      const staged = names(h, r.index).filter((f) => h[f] !== r.index[f]);
      const dirty = Object.keys(r.index).filter((f) => files[f] !== r.index[f]).sort();
      const fresh = Object.keys(files).filter((f) => !(f in r.index) && !ignored(files, f)).sort();
      if (flag('-s', '--short')) return ok([...new Set([...staged, ...dirty])].sort().map((f) => `${staged.includes(f) ? word(h[f], r.index[f])[0]!.toUpperCase().replace('N', 'A') : ' '}${dirty.includes(f) ? word(r.index[f], files[f])[0]!.toUpperCase() : ' '} ${f}\n`).join('') + fresh.map((f) => `?? ${f}\n`).join(''));
      let s = `On branch ${r.head}\n`;
      if (r.remote?.[r.head] && r.remote[r.head] !== headHash(r)) s += `Your branch is ahead of 'origin/${r.head}'.\n  (use "git push" to publish your local commits)\n`;
      if (staged.length) s += `\nChanges to be committed:\n  (use "git restore --staged <file>..." to unstage)\n${staged.map((f) => `\t${word(h[f], r.index[f])}${f}\n`).join('')}`;
      if (dirty.length) s += `\nChanges not staged for commit:\n  (use "git add <file>..." to update what will be committed)\n  (use "git restore <file>..." to discard changes in working directory)\n${dirty.map((f) => `\t${word(r.index[f], files[f])}${f}\n`).join('')}`;
      if (fresh.length) s += `\nUntracked files:\n  (use "git add <file>..." to include in what will be committed)\n${fresh.map((f) => `\t${f}\n`).join('')}`;
      if (!staged.length) s += dirty.length ? '\nno changes added to commit (use "git add" and/or "git commit -a")\n' : fresh.length ? '\nnothing added to commit but untracked files present (use "git add" to track)\n' : 'nothing to commit, working tree clean\n';
      return ok(s);
    }
    case 'add': {
      const want = flag('-A', '--all') && !plain.length ? ['.'] : plain;
      if (!want.length) return bad('Nothing specified, nothing added.');
      for (const p of want) {
        const hit = pick(p, names(files, r.index));
        const open = hit.filter((f) => f in r.index || !ignored(files, f));
        if (hit.length && !open.length && p !== '.') return bad(`The following paths are ignored by one of your .gitignore files:\n${p}`);
        if (!hit.length && p !== '.') return fatal(`pathspec '${p}' did not match any files`);
        for (const f of open) if (files[f] === undefined) delete r.index[f]; else r.index[f] = files[f]!;
      }
      return ok();
    }
    case 'commit': {
      let msg = '';
      a.forEach((x, i) => {
        if (/^-a?m$/.test(x)) msg += (msg ? '\n\n' : '') + (a[i + 1] ?? '');
        else if (x.startsWith('--message=')) msg = x.slice(10);
      });
      if (flag('--amend')) return bad('The practice terminal does not support --amend. Make a new commit.');
      if (a.some((x) => /^-a/.test(x)) || flag('--all')) for (const f of Object.keys(r.index)) if (files[f] === undefined) delete r.index[f]; else r.index[f] = files[f]!;
      const before = headTree(r);
      if (!names(before, r.index).some((f) => before[f] !== r.index[f])) return { ...git(['status'], c), code: 1 };
      if (!msg.trim()) return bad('Aborting commit due to empty commit message. Use git commit -m "what you changed and why"');
      const x = commit(m, r, msg, r.index, headHash(r) ? [headHash(r)!] : []);
      return ok(summary(x, before));
    }
    case 'log': {
      const num = a.map((x) => /^-n?(\d+)$/.exec(x)?.[1]).find(Boolean) ?? (a.includes('-n') ? a[a.indexOf('-n') + 1] : undefined);
      const args2 = plain.filter((x) => !/^\d+$/.test(x));
      const ref = args2[0] && resolve(args2[0]);
      const only = args2.filter((x) => !resolve(x)).flatMap((x) => rel(x) ?? []);
      if (!headHash(r)) return fatal(`your current branch '${r.head}' does not have any commits yet`);
      let l = history(r, ref ? ref.hash : undefined);
      if (only.length) l = l.filter((x) => only.some((f) => x.tree[f] !== r.commits.get(x.parents[0] ?? '')?.tree[f]));
      if (num) l = l.slice(0, Number(num));
      const tip = (x: Commit) => {
        const b = Object.keys(r.branches).filter((k) => r.branches[k] === x.hash).sort((p, q) => Number(q === r.head) - Number(p === r.head));
        const o = Object.keys(r.remote ?? {}).filter((k) => r.remote![k] === x.hash).map((k) => `origin/${k}`);
        const all = [...b.map((k) => (k === r.head ? `HEAD -> ${k}` : k)), ...o];
        return all.length ? ` (${all.join(', ')})` : '';
      };
      if (flag('--oneline')) return ok(l.map((x) => `${short(x.hash)}${tip(x)} ${x.msg.split('\n')[0]}\n`).join(''));
      return ok(l.map((x) => full(x).replace(x.hash, x.hash + tip(x)) + (flag('-p') ? '\n' + diffTree(r.commits.get(x.parents[0] ?? '')?.tree ?? {}, x.tree) : '')).join('\n'));
    }
    case 'show': {
      const ref = plain[0] ?? 'HEAD';
      const f = /^(.+):(.+)$/.exec(ref);
      const x = resolve(f ? f[1]! : ref);
      if (!x) return fatal(`ambiguous argument '${ref}': unknown revision or path not in the working tree.`);
      if (f) return x.tree[f[2]!] === undefined ? fatal(`path '${f[2]}' does not exist in '${f[1]}'`) : ok(x.tree[f[2]!]);
      return ok(full(x) + '\n' + diffTree(r.commits.get(x.parents[0] ?? '')?.tree ?? {}, x.tree));
    }
    case 'diff': {
      const refs = plain.flatMap((x) => x.split(/\.{2,3}/)).map(resolve);
      if (refs.length && refs[0]) return ok(diffTree(refs[0].tree, refs[1]?.tree ?? files));
      const only = plain.flatMap((x) => pick(x, names(files, r.index)));
      const tracked = Object.fromEntries(Object.entries(files).filter(([f]) => f in r.index));
      return ok(flag('--staged', '--cached') ? diffTree(headTree(r), r.index, only) : diffTree(r.index, tracked, only));
    }
    case 'branch': {
      if (flag('-d', '-D')) {
        const b = plain[0] ?? '';
        if (!r.branches[b]) return bad(`error: branch '${b}' not found.`);
        if (b === r.head) return bad(`error: Cannot delete branch '${b}' checked out at '${root}'`);
        if (flag('-d') && !history(r).some((x) => x.hash === r.branches[b])) return bad(`error: The branch '${b}' is not fully merged.`);
        delete r.branches[b];
        return ok(`Deleted branch ${b}.\n`);
      }
      if (plain[0]) {
        if (r.branches[plain[0]]) return fatal(`A branch named '${plain[0]}' already exists.`);
        r.branches[plain[0]] = headHash(r)!;
        return ok();
      }
      return ok(Object.keys(r.branches).sort().map((b) => `${b === r.head ? '*' : ' '} ${b}\n`).join(''));
    }
    case 'switch':
    case 'checkout': {
      if (verb === 'checkout' && a.includes('--')) return git(['restore', ...a.slice(a.indexOf('--') + 1)], c);
      const b = plain[0] ?? '';
      if (flag('-c', '-b', '--create')) {
        if (!/^[\w./-]+$/.test(b)) return fatal(`'${b}' is not a valid branch name`);
        if (r.branches[b]) return fatal(`A branch named '${b}' already exists.`);
        r.branches[b] = headHash(r)!;
        r.head = b;
        return ok(`Switched to a new branch '${b}'\n`);
      }
      if (!r.branches[b]) return verb === 'checkout' && pick(b, Object.keys(r.index)).length ? git(['restore', b], c) : fatal(`invalid reference: ${b}`);
      const e = checkout(r.commits.get(r.branches[b]!)!.tree);
      if (e) return bad(e);
      r.head = b;
      return ok(`Switched to branch '${b}'\n`);
    }
    case 'merge': {
      const other = resolve(plain[0] ?? '');
      if (!plain[0] || !other) return bad(`merge: ${plain[0] ?? ''} - not something we can merge`);
      const mine = resolve('HEAD')!;
      if (history(r).some((x) => x.hash === other.hash)) return ok('Already up to date.\n');
      const theirs = history(r, other.hash);
      if (theirs.some((x) => x.hash === mine.hash)) {
        const e = checkout(other.tree);
        if (e) return bad(e);
        r.branches[r.head] = other.hash;
        return ok(`Updating ${short(mine.hash)}..${short(other.hash)}\nFast-forward\n`);
      }
      const base = theirs.find((x) => history(r).some((y) => y.hash === x.hash))?.tree ?? {};
      const tree: Record<string, string> = {};
      for (const f of names(base, mine.tree, other.tree)) {
        const [o, x, y] = [base[f], mine.tree[f], other.tree[f]];
        if (x !== o && y !== o && x !== y) return bad(`CONFLICT (content): Merge conflict in ${f}\nThe practice terminal does not support resolving conflicts, so nothing was merged.`);
        const v = x === o ? y : x;
        if (v !== undefined) tree[f] = v;
      }
      const e = checkout(tree);
      if (e) return bad(e);
      commit(m, r, `Merge branch '${plain[0]}'`, tree, [mine.hash, other.hash]);
      return ok("Merge made by the 'ort' strategy.\n");
    }
    case 'revert': {
      const x = resolve(plain[0] ?? '');
      if (!plain[0] || !x) return fatal(`bad revision '${plain[0] ?? ''}'`);
      if (!clean(m, root)) return bad('error: your local changes would be overwritten by revert.\nhint: commit your changes or stash them to proceed.\nfatal: revert failed', 128);
      if (x.parents.length > 1) return bad('error: commit is a merge but no -m option was given.\nfatal: revert failed', 128);
      const before = r.commits.get(x.parents[0] ?? '')?.tree ?? {};
      const now = headTree(r);
      const tree = { ...now };
      for (const f of names(before, x.tree)) {
        if (before[f] === x.tree[f]) continue;
        if (now[f] !== x.tree[f]) return bad(`CONFLICT (content): Merge conflict in ${f}\nerror: could not revert ${short(x.hash)}... ${x.msg}\nA later commit changed the same file, and the practice terminal cannot merge it. Nothing was changed.`);
        if (before[f] === undefined) delete tree[f]; else tree[f] = before[f]!;
      }
      const e = checkout(tree);
      if (e) return bad(e);
      const made = commit(m, r, `Revert "${x.msg.split('\n')[0]}"\n\nThis reverts commit ${x.hash}.`, tree, [headHash(r)!]);
      return ok(summary(made, now));
    }
    case 'restore': {
      const staged = flag('--staged', '-S');
      if (!plain.length) return fatal('you must specify path(s) to restore');
      for (const p of plain) {
        const hit = pick(p, names(r.index, staged ? headTree(r) : {}));
        if (!hit.length) return bad(`error: pathspec '${p}' did not match any file(s) known to git`);
        for (const f of hit) {
          if (!staged) {
            const own = m.get(root)!;
            m.write(`${root}/${f}`, r.index[f]!, { owner: own.owner, group: own.group });
          } else if (headTree(r)[f] === undefined) delete r.index[f];
          else r.index[f] = headTree(r)[f]!;
        }
      }
      return ok();
    }
    case 'rm': {
      let s = '';
      for (const p of plain) {
        const hit = pick(p, Object.keys(r.index));
        if (!hit.length) return fatal(`pathspec '${p}' did not match any files`);
        for (const f of hit) {
          delete r.index[f];
          if (!flag('--cached')) {
            const [d, n] = m.parent(`${root}/${f}`);
            d?.kids.delete(n);
          }
          s += `rm '${f}'\n`;
        }
      }
      return ok(s);
    }
    case 'push': {
      if (!r.remote) return fatal("'origin' does not appear to be a git repository");
      const b = plain[1] ?? r.head;
      const old = r.remote[b];
      if (old === r.branches[b]) return { out: '', err: 'Everything up-to-date\n', code: 0 };
      r.remote[b] = r.branches[b]!;
      return { out: '', err: `To git.company.example:${root.split('/').pop()}.git\n   ${old ? `${short(old)}..${short(r.branches[b]!)}` : '* [new branch]'}  ${b} -> ${b}\n`, code: 0 };
    }
    case 'reset':
      return bad('The practice terminal does not support git reset. To undo a shared commit, use git revert. To unstage a file, use git restore --staged.');
    default:
      return bad(`git: '${verb}' is not supported on this practice machine. Type git help.`);
  }
}
