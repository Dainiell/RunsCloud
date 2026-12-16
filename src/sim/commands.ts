/** Commands available on the practice machine. Each follows the common options of the real tool. */
import { Machine, SimError, type DirNode, type FsNode, type Meta } from './machine';
import { extra } from './extra';
import { git, lineDiff } from './git';
import { bad, ok, type Command, type Ctx, type Result } from './shell';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');
const stamp = (t: number) => {
  const d = new Date(t);
  return `${MON[d.getUTCMonth()]} ${two(d.getUTCDate())} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
};
const iso = (t: number) => new Date(t).toISOString().slice(0, 19).replace('T', ' ');
const human = (n: number): string => {
  if (n < 1024) return String(n);
  let u = -1;
  while (n >= 1024 && u < 3) {
    n /= 1024;
    u++;
  }
  return (n < 10 ? (Math.ceil(n * 10) / 10).toFixed(1) : String(Math.ceil(n))) + 'KMGT'[u];
};
export const modeStr = (n: Meta & { t: string }) =>
  (n.t === 'd' ? 'd' : n.t === 'l' ? 'l' : '-') +
  [6, 3, 0].map((s) => ((n.mode >> s) & 4 ? 'r' : '-') + ((n.mode >> s) & 2 ? 'w' : '-') + ((n.mode >> s) & 1 ? 'x' : '-')).join('').replace(/.$/, (x) => (n.mode & 0o1000 ? (x === 'x' ? 't' : 'T') : x));

/** Split flags from operands. `withValue` lists short flags and long options that take a value. */
function opts(args: string[], withValue: string[] = []): { f: Set<string>; v: Record<string, string>; rest: string[] } {
  const f = new Set<string>();
  const v: Record<string, string> = {};
  const rest: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a === '--') {
      rest.push(...args.slice(i + 1));
      break;
    }
    if (a.startsWith('--')) {
      const [k, val] = a.slice(2).split(/=(.*)/s) as [string, string | undefined];
      if (val !== undefined) v[k] = val;
      else if (withValue.includes(k)) v[k] = args[++i] ?? '';
      else f.add(k);
    } else if (a.startsWith('-') && a.length > 1) {
      for (let j = 1; j < a.length; j++) {
        const c = a[j]!;
        if (withValue.includes(c)) {
          v[c] = a.slice(j + 1) || (args[++i] ?? '');
          break;
        }
        f.add(c);
      }
    } else rest.push(a);
  }
  return { f, v, rest };
}
const lines = (s: string) => {
  const l = s.split('\n');
  if (l[l.length - 1] === '') l.pop();
  return l;
};
const join = (l: string[]) => (l.length ? l.join('\n') + '\n' : '');
const path = (c: Ctx, p: string) => c.m.abs(p, c.cwd);
/** Read files, or standard input when none are given. */
function inputs(files: string[], c: Ctx): { name: string; text: string }[] {
  if (!files.length) return [{ name: '-', text: c.stdin }];
  return files.map((p) => ({ name: p, text: p === '-' ? c.stdin : c.sh.readFor(p, c.user) }));
}
const needRoot = (c: Ctx, what: string): Result | null => (c.user === 'root' ? null : bad(`${what}: Permission denied. Try again with sudo.`));
/** Turn a grep or sed pattern into a JavaScript one. */
function re(p: string, extended: boolean, flags = ''): RegExp {
  let s = p.replace(/\[\[:space:\]\]/g, '\\s').replace(/\[\[:digit:\]\]/g, '\\d').replace(/\[:space:\]/g, '\\s').replace(/\[:digit:\]/g, '\\d').replace(/\[:alpha:\]/g, 'a-zA-Z');
  if (!extended) s = s.replace(/\\([+?|(){}])|([+?|(){}])/g, (_, e: string, pl: string) => (e ? e : '\\' + pl));
  try {
    return new RegExp(s, flags);
  } catch {
    throw new SimError(`invalid regular expression: ${p}`);
  }
}
const dirWritable = (c: Ctx, p: string, node?: FsNode): boolean => {
  const [d] = c.m.parent(p);
  if (!d || !c.m.reach(c.user, p) || !c.m.can(c.user, d, 2)) return false;
  return !(d.mode & 0o1000) || c.user === 'root' || !node || node.owner === c.user || d.owner === c.user;
};
const clone = (n: FsNode, meta: Partial<Meta>): FsNode =>
  n.t === 'd' ? { ...n, ...meta, kids: new Map([...n.kids].map(([k, v]) => [k, clone(v, meta)])) } : { ...n, ...meta };

const longRow = (c: Ctx, n: FsNode, name: string, h: boolean) => [modeStr(n), String(n.t === 'd' ? 2 + [...n.kids.values()].filter((k) => k.t === 'd').length : 1), n.owner, n.group, h ? human(n.t === 'd' ? 4096 : c.m.size(n)) : String(n.t === 'd' ? 4096 : c.m.size(n)), stamp(n.mtime), name + (n.t === 'l' ? ` -> ${n.to}` : '')];
const table = (rows: string[][], right: number[] = []) => {
  const w = rows[0]?.map((_, i) => Math.max(...rows.map((r) => r[i]!.length))) ?? [];
  return rows.map((r) => r.map((x, i) => (i === r.length - 1 ? x : right.includes(i) ? x.padStart(w[i]!) : x.padEnd(w[i]!))).join(' ').trimEnd());
};

function parseMode(spec: string, cur: number, isDir: boolean): number {
  if (/^[0-7]{3,4}$/.test(spec)) return parseInt(spec, 8);
  let mode = cur;
  for (const part of spec.split(',')) {
    const m = /^([ugoa]*)([+\-=])([rwxX]*)$/.exec(part);
    if (!m) throw new SimError(`invalid mode: '${spec}'`);
    const who = m[1] === '' || m[1]!.includes('a') ? 'ugo' : m[1]!;
    let bits = 0;
    for (const p of m[3]!) bits |= p === 'r' ? 4 : p === 'w' ? 2 : p === 'x' || isDir || cur & 0o111 ? 1 : 0;
    for (const w of who) {
      const s = w === 'u' ? 6 : w === 'g' ? 3 : 0;
      if (m[2] === '+') mode |= bits << s;
      else if (m[2] === '-') mode &= ~(bits << s);
      else mode = (mode & ~(7 << s)) | (bits << s);
    }
  }
  return mode;
}
const walk = (n: FsNode, p: string, fn: (n: FsNode, p: string, depth: number) => void, depth = 0) => {
  fn(n, p, depth);
  if (n.t === 'd') for (const [k, v] of [...n.kids].sort((a, b) => (a[0] < b[0] ? -1 : 1))) walk(v, p === '/' ? '/' + k : `${p}/${k}`, fn, depth + 1);
};
const bytes = (s: string) => {
  const m = /^([+-]?)(\d+)([ckMG]?)$/.exec(s);
  if (!m) throw new SimError(`Invalid argument \`${s}' to -size`);
  return { sign: m[1]!, n: Number(m[2]) * ({ '': 512, c: 1, k: 1024, M: 1024 ** 2, G: 1024 ** 3 } as Record<string, number>)[m[3]!]! };
};

/** One awk value or condition: $1, $NF, NR, "text", number. */
function awkValue(tok: string, f: string[], nr: number, line: string): string {
  if (tok === '$0') return line;
  if (tok === '$NF') return f[f.length - 1] ?? '';
  if (/^\$\d+$/.test(tok)) return f[Number(tok.slice(1)) - 1] ?? '';
  if (tok === 'NR') return String(nr);
  if (tok === 'NF') return String(f.length);
  if (/^".*"$/s.test(tok)) return tok.slice(1, -1).replace(/\\t/g, '\t').replace(/\\n/g, '\n');
  if (/^-?\d+(\.\d+)?$/.test(tok)) return tok;
  throw new SimError(`the practice terminal does not support this awk expression: ${tok}`);
}
function awkTest(cond: string, f: string[], nr: number, line: string): boolean {
  if (!cond) return true;
  if (cond.includes('||')) return cond.split('||').some((x) => awkTest(x.trim(), f, nr, line));
  if (cond.includes('&&')) return cond.split('&&').every((x) => awkTest(x.trim(), f, nr, line));
  let m = /^(!?)\/(.*)\/$/.exec(cond);
  if (m) return re(m[2]!, true).test(line) !== !!m[1];
  m = /^(\S+?)\s*(!?~)\s*\/(.*)\/$/.exec(cond);
  if (m) return re(m[3]!, true).test(awkValue(m[1]!, f, nr, line)) === (m[2] === '~');
  m = /^(\$?\w+|"[^"]*")\s*(==|!=|>=|<=|>|<)\s*(\$?\w+|"[^"]*"|-?[\d.]+)$/.exec(cond);
  if (!m) throw new SimError(`the practice terminal does not support this awk condition: ${cond}`);
  const a = awkValue(m[1]!, f, nr, line);
  const b = awkValue(m[3]!, f, nr, line);
  const num = a !== '' && b !== '' && !isNaN(Number(a)) && !isNaN(Number(b)) && !m[3]!.startsWith('"');
  const [x, y] = num ? [Number(a), Number(b)] : [a, b];
  return { '==': x === y, '!=': x !== y, '>=': x >= y, '<=': x <= y, '>': x > y, '<': x < y }[m[2]!]!;
}

const MAN: Record<string, [string, number]> = {
  git: ['the version control tool', 1], sha256sum: ['compute and check SHA256 fingerprints', 1], readlink: ['print where a link points', 1],
  ls: ['list directory contents', 1], cat: ['print files', 1], grep: ['print lines that match a pattern', 1], find: ['search for files in a directory tree', 1], chmod: ['change file permissions', 1], chown: ['change file owner and group', 1], df: ['report free disk space', 1], du: ['estimate space used by files', 1], ps: ['report running processes', 1], kill: ['send a signal to a process', 1], systemctl: ['control systemd services', 1], journalctl: ['read the systemd journal', 1], ss: ['show sockets and listening ports', 8], curl: ['transfer a URL', 1], useradd: ['create a user', 8], usermod: ['modify a user', 8], sort: ['sort lines', 1], uniq: ['report or drop repeated lines', 1], cut: ['print selected parts of lines', 1], sed: ['edit text as a stream', 1], tail: ['print the end of a file', 1], head: ['print the start of a file', 1], truncate: ['shrink or extend a file', 1], getent: ['look up users, groups and hosts', 1], ln: ['make links between files', 1], id: ['print user and group ids', 1], ip: ['show addresses and routes', 8], wc: ['count lines, words and bytes', 1],
};

const unitKey = (n: string) => n.replace(/\.service$/, '');
const unitName = (n: string) => (n.endsWith('.timer') ? n : n + '.service');
const journalLine = (m: Machine, j: Machine['journal'][number]) => {
  const d = new Date(j.at);
  return `${MON[d.getUTCMonth()]} ${two(d.getUTCDate())} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())} ${m.hostname} ${j.prog}[${j.pid}]: ${j.msg}`;
};

const test = (args: string[], c: Ctx): boolean => {
  const i = args.findIndex((a) => a === '-o' || a === '-a' || a === '&&' || a === '||');
  if (i > 0) return args[i] === '-o' || args[i] === '||' ? test(args.slice(0, i), c) || test(args.slice(i + 1), c) : test(args.slice(0, i), c) && test(args.slice(i + 1), c);
  if (args[0] === '!') return !test(args.slice(1), c);
  if (args.length === 1) return args[0] !== '';
  if (args.length === 2) {
    const [op, a] = args as [string, string];
    if (op === '-z') return a === '';
    if (op === '-n') return a !== '';
    const n = c.m.get(path(c, a));
    if (op === '-e') return !!n;
    if (op === '-f') return n?.t === 'f';
    if (op === '-d') return n?.t === 'd';
    if (op === '-s') return n?.t === 'f' && c.m.size(n) > 0;
    if (op === '-L') return c.m.get(path(c, a), false)?.t === 'l';
    if (op === '-r') return c.m.canRead(c.user, path(c, a));
    if (op === '-w') return !!n && c.m.can(c.user, n, 2);
    if (op === '-x') return !!n && c.m.can(c.user, n, 1);
  }
  const [a, op, b] = args as [string, string, string];
  switch (op) {
    case '=': case '==': return new RegExp('^' + b.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(a);
    case '!=': return a !== b;
    case '=~': return re(b, true).test(a);
    case '-eq': return Number(a) === Number(b);
    case '-ne': return Number(a) !== Number(b);
    case '-gt': return Number(a) > Number(b);
    case '-ge': return Number(a) >= Number(b);
    case '-lt': return Number(a) < Number(b);
    case '-le': return Number(a) <= Number(b);
  }
  throw new SimError(`${args.join(' ')}: unexpected operator`);
};

export const commands: Record<string, Command> = {
  ':': () => ok(),
  ...extra,
  git,
  true: () => ok(),
  false: () => ({ out: '', err: '', code: 1 }),
  pwd: (_, c) => ok(c.cwd + '\n'),
  cd(args, c) {
    const to = args[0] === '-' ? (c.env['OLDPWD'] ?? c.cwd) : path(c, args[0] ?? c.m.users.get(c.sh.user)!.home);
    const n = c.m.get(to);
    if (!n) return bad(`bash: cd: ${args[0]}: No such file or directory`);
    if (n.t !== 'd') return bad(`bash: cd: ${args[0]}: Not a directory`);
    if (!c.m.reach(c.user, to) || !c.m.can(c.user, n, 1)) return bad(`bash: cd: ${args[0]}: Permission denied`);
    c.env['OLDPWD'] = c.cwd;
    c.sh.cwd = to;
    return ok();
  },
  ls(args, c) {
    const { f, rest } = opts(args);
    const targets = rest.length ? rest : ['.'];
    let err = '';
    const blocks: string[] = [];
    const fmt = (rows: [string, FsNode][]) => {
      if (f.has('t')) rows.sort((a, b) => b[1].mtime - a[1].mtime);
      if (f.has('S')) rows.sort((a, b) => c.m.size(b[1]) - c.m.size(a[1]));
      if (f.has('r')) rows.reverse();
      if (f.has('l')) return join(table(rows.map(([n, x]) => longRow(c, x, n, f.has('h'))), [1, 4]));
      const names = rows.map(([n]) => n);
      return names.length ? (c.tty && !f.has('1') ? names.join('  ') + '\n' : join(names)) : '';
    };
    const files: [string, FsNode][] = [];
    for (const t of targets) {
      const p = path(c, t);
      const n = c.m.get(p, !f.has('l') || t.endsWith('/'));
      if (!c.m.reach(c.user, p)) err += `ls: cannot access '${t}': Permission denied\n`;
      else if (!n) err += `ls: cannot access '${t}': No such file or directory\n`;
      else if (n.t !== 'd' || f.has('d')) files.push([t, n]);
      else if (!c.m.can(c.user, n, 4)) err += `ls: cannot open directory '${t}': Permission denied\n`;
      else {
        let rows = [...n.kids].sort((a, b) => a[0].replace(/^\./, '').localeCompare(b[0].replace(/^\./, ''))) as [string, FsNode][];
        if (!f.has('a') && !f.has('A')) rows = rows.filter(([k]) => !k.startsWith('.'));
        else if (f.has('a')) rows = [['.', n], ['..', c.m.get(p + '/..')!], ...rows];
        blocks.push((targets.length > 1 ? `${t}:\n` : '') + (f.has('l') ? 'total ' + rows.length * 4 + '\n' : '') + fmt(rows));
      }
    }
    if (files.length) blocks.unshift(fmt(files));
    return { out: blocks.join('\n'), err, code: err ? 2 : 0 };
  },
  cat(args, c) {
    const { f, rest } = opts(args);
    let out = '';
    let err = '';
    for (const p of rest.length ? rest : ['-']) {
      try {
        out += p === '-' ? c.stdin : c.sh.readFor(p, c.user);
      } catch (e) {
        err += `cat: ${(e as Error).message}\n`;
      }
    }
    if (f.has('n')) out = join(lines(out).map((l, i) => `${String(i + 1).padStart(6)}\t${l}`));
    return { out, err, code: err ? 1 : 0 };
  },
  less: (a, c) => commands['cat']!(a.filter((x) => !x.startsWith('-') && !x.startsWith('+')), c),
  more: (a, c) => commands['less']!(a, c),
  echo(args) {
    let i = 0;
    let nl = true;
    let esc = false;
    for (; /^-[neE]+$/.test(args[i] ?? ''); i++) {
      if (args[i]!.includes('n')) nl = false;
      if (args[i]!.includes('e')) esc = true;
    }
    const s = args.slice(i).join(' ');
    return ok((esc ? s.replace(/\\n/g, '\n').replace(/\\t/g, '\t') : s) + (nl ? '\n' : ''));
  },
  printf(args) {
    const [fmt = '', ...rest] = args;
    const f = fmt.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    let out = '';
    do {
      out += f.replace(/%(-?\d*)([sd%])/g, (_, w: string, t: string) => {
        if (t === '%') return '%';
        const v = rest.shift() ?? (t === 'd' ? '0' : '');
        return w.startsWith('-') ? v.padEnd(Number(w.slice(1))) : v.padStart(Number(w) || 0);
      });
    } while (rest.length && /%-?\d*[sd]/.test(f));
    return ok(out);
  },
  head(args, c) {
    const { v, rest, f } = opts(args, ['n', 'c']);
    const n = Number(v['n'] ?? [...f].filter((x) => /\d/.test(x)).join('')) || 10;
    const all = inputs(rest, c);
    return ok(all.map((i) => (all.length > 1 ? `==> ${i.name} <==\n` : '') + join(lines(i.text).slice(0, n))).join('\n'));
  },
  tail(args, c) {
    const { v, rest, f } = opts(args, ['n', 'c']);
    const spec = v['n'] ?? ([...f].filter((x) => /\d/.test(x)).join('') || '10');
    const all = inputs(rest, c);
    const out = all.map((i) => (all.length > 1 ? `==> ${i.name} <==\n` : '') + join(spec.startsWith('+') ? lines(i.text).slice(Number(spec) - 1) : lines(i.text).slice(-Number(spec)))).join('\n');
    return ok(out + (f.has('f') || f.has('F') ? '(The practice terminal prints the current end of the file and does not keep following it.)\n' : ''));
  },
  wc(args, c) {
    const { f, rest } = opts(args);
    const any = f.size > 0;
    const rows = inputs(rest, c).map((i) => [(i.text.match(/\n/g) ?? []).length, i.text.split(/\s+/).filter(Boolean).length, new TextEncoder().encode(i.text).length, i.name] as const);
    return ok(join(rows.map(([l, w, b, n]) => [(!any || f.has('l')) && l, (!any || f.has('w')) && w, (!any || f.has('c')) && b, n !== '-' && n].filter((x) => x !== false).join(' '))));
  },
  grep(args, c) {
    const { f, v, rest } = opts(args, ['e', 'A', 'B', 'C', 'm', 'include', 'exclude-dir']);
    const pat = v['e'] ?? rest.shift();
    if (pat === undefined) return bad('Usage: grep [OPTION]... PATTERNS [FILE]...', 2);
    const fixed = f.has('F') ? pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : pat;
    const rx = re(f.has('w') ? `\\b(?:${fixed})\\b` : fixed, f.has('E') || f.has('P') || f.has('F') || f.has('w'), 'g' + (f.has('i') ? 'i' : ''));
    const rec = f.has('r') || f.has('R');
    let err = '';
    const files: { name: string; text: string }[] = [];
    if (rec) {
      for (const t of rest.length ? rest : ['.']) {
        const n = c.m.get(path(c, t));
        if (!n) err += `grep: ${t}: No such file or directory\n`;
        else
          walk(n, t.replace(/(.)\/$/, '$1'), (x, p) => {
            if (x.t !== 'f') return;
            if (v['include'] && !re('^' + v['include'].replace(/\./g, '\\.').replace(/\*/g, '.*') + '$', true).test(p.split('/').pop()!)) return;
            if (c.m.canRead(c.user, path(c, p))) files.push({ name: p, text: x.data });
            else if (!f.has('s')) err += `grep: ${p}: Permission denied\n`;
          });
      }
    } else if (!rest.length) files.push({ name: '(standard input)', text: c.stdin });
    else
      for (const p of rest) {
        try {
          files.push({ name: p, text: c.sh.readFor(p, c.user) });
        } catch (e) {
          err += `grep: ${(e as Error).message}\n`;
        }
      }
    const tag = (files.length > 1 || rec || f.has('H')) && !f.has('h');
    const out: string[] = [];
    let hit = false;
    const before = Number(v['B'] ?? v['C'] ?? 0);
    const after = Number(v['A'] ?? v['C'] ?? 0);
    for (const file of files) {
      const ls = lines(file.text);
      const match = ls.map((l) => ((rx.lastIndex = 0), rx.test(l) !== f.has('v')));
      const count = match.filter(Boolean).length;
      if (count) hit = true;
      if (f.has('q')) continue;
      if (f.has('l')) count && out.push(file.name);
      else if (f.has('c')) out.push((tag ? file.name + ':' : '') + count);
      else {
        let shown = 0;
        ls.forEach((l, i) => {
          const near = match[i] || match.slice(Math.max(0, i - after), i).some(Boolean) || match.slice(i + 1, i + 1 + before).some(Boolean);
          if (!near || (v['m'] && shown >= Number(v['m']))) return;
          if (match[i]) shown++;
          const pre = (tag ? file.name + (match[i] ? ':' : '-') : '') + (f.has('n') ? i + 1 + (match[i] ? ':' : '-') : '');
          if (f.has('o')) for (const m of l.match(rx) ?? []) out.push(pre + m);
          else out.push(pre + l);
        });
      }
    }
    return { out: join(out), err, code: hit ? 0 : err ? 2 : 1 };
  },
  sort(args, c) {
    const { f, v, rest } = opts(args, ['k', 't', 'o']);
    let ls = inputs(rest, c).flatMap((i) => lines(i.text));
    const spec = v['k'] ?? '';
    const k = parseInt(spec) || 0;
    const num = f.has('n') || /n/.test(spec);
    const rev = f.has('r') || /r/.test(spec);
    const val = (l: string) => (k ? (l.trim().split(v['t'] ?? /\s+/)[k - 1] ?? '') : l);
    const size = (s: string) => parseFloat(s) * 1024 ** ' KMGT'.indexOf(/[KMGT]/.exec(s)?.[0] ?? ' ');
    ls.sort((a, b) => {
      const [x, y] = [val(a), val(b)];
      const d = f.has('h') ? (size(x) || 0) - (size(y) || 0) : num ? (parseFloat(x) || 0) - (parseFloat(y) || 0) : x < y ? -1 : x > y ? 1 : 0;
      return (d || (a < b ? -1 : a > b ? 1 : 0)) * (rev ? -1 : 1);
    });
    if (f.has('u')) ls = ls.filter((l, i) => i === 0 || val(l) !== val(ls[i - 1]!));
    return ok(join(ls));
  },
  uniq(args, c) {
    const { f, rest } = opts(args);
    const out: [string, number][] = [];
    for (const l of lines(inputs(rest.slice(0, 1), c)[0]!.text)) {
      const last = out[out.length - 1];
      if (last && last[0] === l) last[1]++;
      else out.push([l, 1]);
    }
    return ok(join(out.filter(([, n]) => (!f.has('d') || n > 1) && (!f.has('u') || n === 1)).map(([l, n]) => (f.has('c') ? `${String(n).padStart(7)} ${l}` : l))));
  },
  cut(args, c) {
    const { v, rest } = opts(args, ['d', 'f', 'c']);
    const spec = (v['f'] ?? v['c'] ?? '').split(',').map((r) => r.split('-').map((x) => Number(x)));
    const pick = (i: number) => spec.some((r) => (r.length === 1 ? i === r[0] : i >= (r[0] || 1) && i <= (r[1] || Infinity)));
    if (!v['f'] && !v['c']) return bad('cut: you must specify a list of bytes, characters, or fields');
    const d = v['d'] ?? '\t';
    return ok(join(inputs(rest, c).flatMap((i) => lines(i.text)).map((l) => (v['c'] ? [...l].filter((_, i) => pick(i + 1)).join('') : l.includes(d) ? l.split(d).filter((_, i) => pick(i + 1)).join(d) : l))));
  },
  tr(args, c) {
    const { f, rest } = opts(args);
    const set = (s = '') => s.replace(/\\n/g, '\n').replace(/(.)-(.)/g, (_, a: string, b: string) => Array.from({ length: b.charCodeAt(0) - a.charCodeAt(0) + 1 }, (_, i) => String.fromCharCode(a.charCodeAt(0) + i)).join(''));
    const [a, b] = [set(rest[0]), set(rest[1])];
    let out = '';
    for (const ch of c.stdin) {
      const i = a.indexOf(ch);
      if (f.has('d') && i >= 0) continue;
      const r = i >= 0 && b ? b[Math.min(i, b.length - 1)]! : ch;
      if (f.has('s') && out.endsWith(r) && (b || a).includes(r)) continue;
      out += r;
    }
    return ok(out);
  },
  awk(args, c) {
    const { v, rest } = opts(args, ['F', 'v']);
    const prog = rest.shift() ?? '';
    const m = /^\s*([^{]*?)\s*(?:\{\s*print\s*(.*?)\s*;?\s*\})?\s*$/s.exec(prog);
    if (!m || (!m[1] && !prog.includes('{')) || /\bEND\b|\bBEGIN\b/.test(prog)) return bad('awk: the practice terminal supports conditions and print, for example: awk \'$9 >= 500 {print $7}\'', 2);
    const items = (m[2] ?? '').match(/"[^"]*"|,|\$\w+|[\w.]+|\S/g) ?? [];
    const out: string[] = [];
    lines(inputs(rest, c).map((i) => i.text).join('')).forEach((line, i) => {
      const f = v['F'] ? line.split(v['F'].length > 1 ? re(v['F'], true) : v['F']) : line.trim().split(/\s+/);
      if (!awkTest(m[1]!, f, i + 1, line)) return;
      out.push(items.length ? items.map((t) => (t === ',' ? ' ' : awkValue(t, f, i + 1, line))).join('') : line);
    });
    return ok(join(out));
  },
  sed(args, c) {
    const { f, v, rest } = opts(args.map((a) => (a.startsWith('-i') && a.length > 2 && a !== '-in' ? '-i' : a)), ['e']);
    const script = v['e'] ?? rest.shift() ?? '';
    const m = /^(?:(\d+|\$|\/(?:\\.|[^/])*\/)(?:,(\d+|\$|\/(?:\\.|[^/])*\/))?)?\s*(?:([pd])|s([|/#,@])((?:\\.|(?!\4).)*)\4((?:\\.|(?!\4).)*)\4([gIi]*)|([aic])\\?\s*(.*))$/s.exec(script.trim());
    if (!m) return bad(`sed: the practice terminal does not support this expression: ${script}`);
    const ext = f.has('E') || f.has('r');
    const edit = (text: string) => {
      const ls = lines(text);
      const out: string[] = [];
      let on = false;
      const at = (a: string, l: string, i: number) => (a === '$' ? i === ls.length - 1 : a.startsWith('/') ? re(a.slice(1, -1).replace(/\\\//g, '/'), ext).test(l) : Number(a) === i + 1);
      ls.forEach((l, i) => {
        let hit = !m[1];
        if (m[1] && !m[2]) hit = at(m[1], l, i);
        else if (m[1] && m[2]) {
          if (!on && at(m[1], l, i)) on = hit = true;
          else if (on) hit = true;
          if (on && at(m[2], l, i)) on = false;
        }
        if (hit && m[3] === 'd') return;
        if (hit && m[8] === 'i') out.push(m[9]!);
        if (hit && m[8] === 'c') return void out.push(m[9]!);
        if (hit && m[4]) l = l.replace(re(m[5]!.replaceAll('\\' + m[4], m[4]), ext, (m[7]!.includes('g') ? 'g' : '') + (/i/i.test(m[7]!) ? 'i' : '')), m[6]!.replaceAll('\\' + m[4], m[4]).replace(/\$/g, '$$$$').replace(/\\(\d)/g, '$$$1').replace(/(^|[^\\])&/g, '$1$$&'));
        if (!f.has('n')) out.push(l);
        if (hit && m[3] === 'p') out.push(l);
        if (hit && m[8] === 'a') out.push(m[9]!);
      });
      return join(out);
    };
    if (!f.has('i')) return ok(edit(inputs(rest, c).map((i) => i.text).join('')));
    for (const p of rest) {
      const e = c.sh.writeFor(p, edit(c.sh.readFor(p, c.user)), false, c.user);
      if (e) return bad(`sed: couldn't edit ${e}`, 4);
    }
    return ok();
  },
  tee(args, c) {
    const { f, rest } = opts(args);
    let err = '';
    for (const p of rest) {
      const e = c.sh.writeFor(p, c.stdin, f.has('a'), c.user);
      if (e) err += `tee: ${e}\n`;
    }
    return { out: c.stdin, err, code: err ? 1 : 0 };
  },
  xargs(args, c) {
    const { v } = opts(args.slice(0, args[0] === '-n' || args[0] === '-I' ? 2 : 0), ['n', 'I']);
    const cmd = args.slice(v['n'] || v['I'] ? 2 : 0);
    const items = v['I'] ? lines(c.stdin) : c.stdin.split(/\s+/).filter(Boolean);
    const size = v['I'] ? 1 : Number(v['n'] ?? items.length) || 1;
    const acc = ok();
    for (let i = 0; i < items.length; i += size) {
      const r = c.sh.call(v['I'] ? cmd.map((x) => x.replaceAll(v['I']!, items[i]!)) : [...cmd, ...items.slice(i, i + size)], '', false, c.user);
      acc.out += r.out;
      acc.err += r.err;
      acc.code = r.code ? 123 : acc.code;
    }
    return acc;
  },
  diff(args, c) {
    const { rest } = opts(args);
    if (rest.length !== 2) return bad("diff: missing operand. Give two files.", 2);
    const ops = lineDiff(c.sh.readFor(rest[0]!, c.user), c.sh.readFor(rest[1]!, c.user));
    const span = (from: number, n: number) => (n > 1 ? `${from},${from + n - 1}` : String(from));
    let [a, b, i] = [0, 0, 0];
    let out = '';
    while (i < ops.length) {
      if (ops[i]!.k === ' ') (a++, b++, i++);
      else {
        const del: string[] = [];
        const add: string[] = [];
        while (i < ops.length && ops[i]!.k !== ' ') (ops[i]!.k === '-' ? del : add).push(ops[i++]!.text);
        const kind = del.length && add.length ? 'c' : del.length ? 'd' : 'a';
        out += `${kind === 'a' ? a : span(a + 1, del.length)}${kind}${kind === 'd' ? b : span(b + 1, add.length)}\n` + del.map((l) => `< ${l}\n`).join('') + (kind === 'c' ? '---\n' : '') + add.map((l) => `> ${l}\n`).join('');
        a += del.length;
        b += add.length;
      }
    }
    return { out, err: '', code: out ? 1 : 0 };
  },
  mkdir(args, c) {
    const { f, v, rest } = opts(args, ['m']);
    for (const p of rest) {
      const a = path(c, p);
      if (c.m.get(a)) {
        if (f.has('p')) continue;
        return bad(`mkdir: cannot create directory '${p}': File exists`);
      }
      let probe = a;
      while (!c.m.parent(probe)[0]) probe = c.m.abs(probe + '/..');
      if (probe !== a && !f.has('p')) return bad(`mkdir: cannot create directory '${p}': No such file or directory`);
      if (!dirWritable(c, probe)) return bad(`mkdir: cannot create directory '${p}': Permission denied`);
      const g = c.m.users.get(c.user)!.group;
      let cur = '';
      for (const part of a.split('/').filter(Boolean)) {
        cur += '/' + part;
        if (!c.m.get(cur)) c.m.mkdirp(cur, { owner: c.user, group: g, mode: 0o755 });
      }
      if (v['m']) c.m.get(a)!.mode = parseMode(v['m'], 0o755, true);
    }
    return ok();
  },
  rmdir(args, c) {
    for (const p of args) {
      const n = c.m.get(path(c, p), false);
      if (n?.t !== 'd') return bad(`rmdir: failed to remove '${p}': No such file or directory`);
      if (n.kids.size) return bad(`rmdir: failed to remove '${p}': Directory not empty`);
      if (!dirWritable(c, path(c, p), n)) return bad(`rmdir: failed to remove '${p}': Permission denied`);
      const [d, name] = c.m.parent(path(c, p));
      d!.kids.delete(name);
    }
    return ok();
  },
  touch(args, c) {
    for (const p of opts(args).rest) {
      const n = c.m.get(path(c, p));
      if (n) n.mtime = c.m.now;
      else {
        const e = c.sh.writeFor(p, '', false, c.user);
        if (e) return bad(`touch: cannot touch ${e.replace(/^(.*?):/, "'$1':")}`);
      }
    }
    return ok();
  },
  rm(args, c) {
    const { f, rest } = opts(args);
    let err = '';
    for (const p of rest) {
      const a = path(c, p);
      const n = c.m.get(a, false);
      if (!n) {
        if (!f.has('f')) err += `rm: cannot remove '${p}': No such file or directory\n`;
      } else if (a === '/') err += "rm: it is dangerous to operate recursively on '/'\n";
      else if (n.t === 'd' && !f.has('r') && !f.has('R')) err += `rm: cannot remove '${p}': Is a directory\n`;
      else if (!dirWritable(c, a, n)) err += `rm: cannot remove '${p}': Permission denied\n`;
      else {
        const [d, name] = c.m.parent(a);
        d!.kids.delete(name);
      }
    }
    return { out: '', err, code: err ? 1 : 0 };
  },
  cp(args, c) {
    const { f, rest } = opts(args);
    const to = rest.pop();
    if (!to || !rest.length) return bad('cp: missing file operand');
    const dest = c.m.get(path(c, to));
    for (const p of rest) {
      const n = c.m.get(path(c, p));
      if (!n) return bad(`cp: cannot stat '${p}': No such file or directory`);
      if (n.t === 'd' && !f.has('r') && !f.has('R') && !f.has('a')) return bad(`cp: -r not specified; omitting directory '${p}'`);
      const target = path(c, dest?.t === 'd' ? `${to}/${p.replace(/\/$/, '').split('/').pop()}` : to);
      if (n.t === 'f') {
        const e = c.sh.writeFor(target, c.sh.readFor(p, c.user), false, c.user);
        if (e) return bad(`cp: cannot create regular file '${to}': ${e.split(': ').pop()}`);
        const made = c.m.get(target)!;
        if (dest?.t !== 'f') made.mode = n.mode;
        if (f.has('p') || f.has('a')) Object.assign(made, c.user === 'root' ? { owner: n.owner, group: n.group } : {}, { mtime: n.mtime });
      } else {
        if (!dirWritable(c, target)) return bad(`cp: cannot create directory '${to}': Permission denied`);
        const [d, name] = c.m.parent(target);
        d!.kids.set(name, clone(n, f.has('a') && c.user === 'root' ? {} : { owner: c.user, group: c.m.users.get(c.user)!.group }));
      }
    }
    return ok();
  },
  mv(args, c) {
    const { rest } = opts(args);
    const to = rest.pop();
    if (!to || !rest.length) return bad('mv: missing file operand');
    const dest = c.m.get(path(c, to));
    for (const p of rest) {
      const a = path(c, p);
      const n = c.m.get(a, false);
      if (!n) return bad(`mv: cannot stat '${p}': No such file or directory`);
      const target = path(c, dest?.t === 'd' ? `${to}/${p.replace(/\/$/, '').split('/').pop()}` : to);
      if (!dirWritable(c, a, n) || !dirWritable(c, target)) return bad(`mv: cannot move '${p}' to '${to}': Permission denied`);
      const [d, name] = c.m.parent(target);
      if (!d) return bad(`mv: cannot move '${p}' to '${to}': No such file or directory`);
      const [sd, sn] = c.m.parent(a);
      sd!.kids.delete(sn);
      d.kids.set(name, n);
    }
    return ok();
  },
  ln(args, c) {
    const { f, rest } = opts(args);
    const [to, name] = rest as [string, string];
    if (!f.has('s')) return bad('ln: the practice terminal supports symbolic links only. Use ln -s');
    const a = path(c, c.m.get(path(c, name), !f.has('n'))?.t === 'd' ? `${name}/${to.split('/').pop()}` : name);
    const old = c.m.get(a, false);
    if (old && !f.has('f')) return bad(`ln: failed to create symbolic link '${name}': File exists`);
    if (!dirWritable(c, a, old)) return bad(`ln: failed to create symbolic link '${name}': Permission denied`);
    const [d, n] = c.m.parent(a);
    d!.kids.set(n, { t: 'l', to, mode: 0o777, owner: c.user, group: c.m.users.get(c.user)!.group, mtime: c.m.now });
    return ok();
  },
  chmod(args, c) {
    const rec = args.includes('-R');
    const [spec, ...files] = args.filter((a) => a !== '-R' && a !== '-v');
    if (!spec || !files.length) return bad('chmod: missing operand');
    for (const p of files) {
      const n = c.m.get(path(c, p));
      if (!n || !c.m.reach(c.user, path(c, p))) return bad(`chmod: cannot access '${p}': ${n ? 'Permission denied' : 'No such file or directory'}`);
      const apply = (x: FsNode) => {
        if (c.user !== 'root' && x.owner !== c.user) throw new SimError(`changing permissions of '${p}': Operation not permitted`);
        x.mode = parseMode(spec, x.mode, x.t === 'd');
      };
      if (rec) walk(n, p, apply);
      else apply(n);
    }
    return ok();
  },
  chown(args, c) {
    const rec = args.includes('-R');
    const [spec, ...files] = args.filter((a) => a !== '-R' && a !== '-v');
    if (!spec || !files.length) return bad('chown: missing operand');
    const [u, g] = spec.split(':') as [string, string | undefined];
    if (u && !c.m.users.has(u)) return bad(`chown: invalid user: '${spec}'`);
    if (g && !c.m.groups.has(g)) return bad(`chown: invalid group: '${spec}'`);
    for (const p of files) {
      const n = c.m.get(path(c, p));
      if (!n) return bad(`chown: cannot access '${p}': No such file or directory`);
      if (c.user !== 'root') return bad(`chown: changing ownership of '${p}': Operation not permitted`);
      const apply = (x: FsNode) => {
        if (u) x.owner = u;
        if (g) x.group = g;
        else if (g === '' && u) x.group = c.m.users.get(u)!.group;
      };
      if (rec) walk(n, p, apply);
      else apply(n);
    }
    return ok();
  },
  chgrp: (args, c) => commands['chown']!(args.map((a, i) => (i === args.findIndex((x) => !x.startsWith('-')) ? ':' + a : a)), c),
  stat(args, c) {
    const { v, rest } = opts(args, ['c']);
    return ok(rest.map((p) => {
      const n = c.m.get(path(c, p));
      if (!n) throw new SimError(`cannot statx '${p}': No such file or directory`);
      const oct = (n.mode & 0o7777).toString(8);
      if (v['c']) return v['c'].replace(/%a/g, oct).replace(/%U/g, n.owner).replace(/%G/g, n.group).replace(/%n/g, p).replace(/%s/g, String(c.m.size(n))).replace(/%A/g, modeStr(n)) + '\n';
      return `  File: ${p}\n  Size: ${c.m.size(n)}\t${n.t === 'd' ? 'directory' : 'regular file'}\nAccess: (${oct.padStart(4, '0')}/${modeStr(n)})  Uid: ${n.owner}   Gid: ${n.group}\nModify: ${iso(n.mtime)}\n`;
    }).join(''));
  },
  find(args, c) {
    const starts: string[] = [];
    while (args.length && !args[0]!.startsWith('-') && args[0] !== '!') starts.push(args.shift()!);
    if (!starts.length) starts.push('.');
    type T = (n: FsNode, p: string, d: number) => boolean;
    const tests: T[] = [];
    let max = Infinity;
    let action: 'print' | 'delete' | string[] = 'print';
    let neg = false;
    const add = (t: T) => {
      const no = neg;
      tests.push((n, p, d) => t(n, p, d) !== no);
      neg = false;
    };
    const glob = (g: string, i = '') => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', i);
    for (let i = 0; i < args.length; i++) {
      const a = args[i]!;
      const x = args[i + 1] ?? '';
      if (a === '!' || a === '-not') neg = true;
      else if (a === '-maxdepth') (max = Number(x)), i++;
      else if (a === '-name') add((_, p) => glob(x).test(p.split('/').pop()!)), i++;
      else if (a === '-iname') add((_, p) => glob(x, 'i').test(p.split('/').pop()!)), i++;
      else if (a === '-path') add((_, p) => glob(x).test(p)), i++;
      else if (a === '-type') add((n) => n.t === x), i++;
      else if (a === '-user') add((n) => n.owner === x), i++;
      else if (a === '-group') add((n) => n.group === x), i++;
      else if (a === '-empty') add((n) => (n.t === 'd' ? !n.kids.size : c.m.size(n) === 0));
      else if (a === '-size') {
        const s = bytes(x);
        add((n) => { const z = n.t === 'd' ? 4096 : c.m.size(n); return s.sign === '+' ? z > s.n : s.sign === '-' ? z < s.n : z === s.n; });
        i++;
      } else if (a === '-mtime') {
        const k = Number(x.replace(/[+-]/, ''));
        add((n) => { const d = Math.floor((c.m.now - n.mtime) / 864e5); return x.startsWith('+') ? d > k : x.startsWith('-') ? d < k : d === k; });
        i++;
      } else if (a === '-perm') {
        const k = parseInt(x.replace(/[-/]/, ''), 8);
        add((n) => (x.startsWith('-') ? (n.mode & k) === k : x.startsWith('/') ? (n.mode & k) > 0 : n.mode === k));
        i++;
      } else if (a === '-print') action = 'print';
      else if (a === '-delete') action = 'delete';
      else if (a === '-exec') {
        const e = args.findIndex((y, j) => j > i && (y === ';' || y === '+'));
        if (e < 0) return bad("find: missing argument to `-exec'");
        action = args.slice(i + 1, e);
        i = e;
      } else return bad(`find: unknown predicate \`${a}'`);
    }
    const hits: string[] = [];
    let err = '';
    for (const s of starts) {
      const n = c.m.get(path(c, s));
      if (!n) err += `find: '${s}': No such file or directory\n`;
      else
        walk(n, s.replace(/(.)\/$/, '$1'), (x, p, d) => {
          if (d > max || !c.m.reach(c.user, path(c, p))) return;
          if (x.t === 'd' && d < max && !c.m.can(c.user, x, 4)) err += `find: '${p}': Permission denied\n`;
          if (tests.every((t) => t(x, p, d))) hits.push(p);
        });
    }
    if (action === 'print') return { out: join(hits), err, code: err ? 1 : 0 };
    const acc: Result = { out: '', err, code: 0 };
    for (const h of hits.reverse()) {
      const r = c.sh.call(action === 'delete' ? ['rm', '-r', h] : action.map((w) => w.replaceAll('{}', h)), '', false, c.user);
      acc.out += r.out;
      acc.err += r.err;
    }
    return acc;
  },
  du(args, c) {
    const { f, v, rest } = opts(args, ['d', 'max-depth']);
    const show = (n: number) => (f.has('h') ? human(n) : String(Math.ceil(n / 1024)));
    const max = f.has('s') ? 0 : Number(v['d'] ?? v['max-depth'] ?? Infinity);
    const out: string[] = [];
    let err = '';
    for (const t of rest.length ? rest : ['.']) {
      const root = c.m.get(path(c, t));
      if (!root) {
        err += `du: cannot access '${t}': No such file or directory\n`;
        continue;
      }
      const visit = (n: FsNode, p: string, d: number): number => {
        if (n.t !== 'd') {
          if ((f.has('a') && d <= max) || d === 0) out.push(`${show(c.m.size(n))}\t${p}`);
          return c.m.size(n);
        }
        if (!c.m.can(c.user, n, 4)) {
          err += `du: cannot read directory '${p}': Permission denied\n`;
          return 4096;
        }
        let s = 4096;
        for (const [k, x] of n.kids) s += visit(x, p === '/' ? '/' + k : `${p}/${k}`, d + 1);
        if (d <= max) out.push(`${show(s)}\t${p}`);
        return s;
      };
      visit(root, t.replace(/(.)\/$/, '$1'), 0);
    }
    return { out: join(out), err, code: err ? 1 : 0 };
  },
  df(args, c) {
    const h = opts(args).f.has('h');
    const s = (n: number) => (h ? human(n) : String(Math.ceil(n / 1024)));
    const u = c.m.used();
    return ok(join(table([['Filesystem', h ? 'Size' : '1K-blocks', 'Used', 'Avail', 'Use%', 'Mounted on'], ['/dev/sda1', s(c.m.disk.size), s(u), s(c.m.disk.size - u), Math.ceil((u / c.m.disk.size) * 100) + '%', '/'], ['tmpfs', s(2 * 1024 ** 3), '0', s(2 * 1024 ** 3), '0%', '/dev/shm']], [1, 2, 3, 4])));
  },
  truncate(args, c) {
    const { v, rest } = opts(args, ['s', 'size']);
    const s = Number(v['s'] ?? v['size']);
    if (isNaN(s)) return bad("truncate: you must specify '--size'");
    for (const p of rest) {
      const n = c.m.get(path(c, p));
      if (n?.t !== 'f') return bad(`truncate: cannot open '${p}' for writing: No such file or directory`);
      if (!c.m.reach(c.user, path(c, p)) || !c.m.can(c.user, n, 2)) return bad(`truncate: cannot open '${p}' for writing: Permission denied`);
      n.data = n.data.slice(0, s);
      delete n.size;
      n.mtime = c.m.now;
    }
    return ok();
  },
  nano(args, c) {
    const p = args.filter((a) => !a.startsWith('-') && !a.startsWith('+'))[0];
    if (!p) return bad('nano: give the name of a file to edit');
    const a = path(c, p);
    if (c.m.get(a)?.t === 'd') return bad(`nano: ${p} is a directory`);
    if (c.m.get(a) && !c.m.canRead(c.user, a)) return bad(`nano: ${p}: Permission denied`);
    c.sh.request = { kind: 'edit', path: a, user: c.user };
    return ok();
  },
  vim: (a, c) => commands['nano']!(a, c),
  vi: (a, c) => commands['nano']!(a, c),

  // ---------- processes ----------
  ps(args, c) {
    const a = args.join('');
    const { v } = opts(args, ['p', 'u', 'o', 'C']);
    let list = c.m.procs;
    if (v['p']) list = list.filter((p) => v['p']!.split(',').includes(String(p.pid)));
    else if (!/a|e|A/.test(a)) list = list.filter((p) => p.user === c.user);
    if (/aux/.test(a) || a === 'au' || a === 'ax') return ok(join(table([['USER', 'PID', '%CPU', '%MEM', 'STAT', 'START', 'COMMAND'], ...list.map((p) => [p.user, String(p.pid), '0.0', '0.2', 'Ss', stamp(p.started).slice(-5), p.cmd])], [1, 2, 3])));
    if (/f/.test(a)) return ok(join(table([['UID', 'PID', 'PPID', 'STIME', 'CMD'], ...list.map((p) => [p.user, String(p.pid), '1', stamp(p.started).slice(-5), p.cmd])], [1, 2])));
    return ok(join(table([['PID', 'TTY', 'CMD'], ...list.map((p) => [String(p.pid), '?', p.cmd.split(/[ :]/)[0]!.split('/').pop()!])], [0])));
  },
  pgrep(args, c) {
    const { f, rest } = opts(args);
    const rx = re(rest[0] ?? '.', true);
    const l = c.m.procs.filter((p) => rx.test(f.has('f') ? p.cmd : p.cmd.split(' ')[0]!));
    return { out: join(l.map((p) => (f.has('a') || f.has('l') ? `${p.pid} ${p.cmd}` : String(p.pid)))), err: '', code: l.length ? 0 : 1 };
  },
  kill(args, c) {
    const force = args.some((a) => /^-(9|KILL|SIGKILL|s9)$/.test(a));
    for (const a of args.filter((x) => !x.startsWith('-'))) {
      const p = c.m.procs.find((x) => x.pid === Number(a));
      if (!p) return bad(`bash: kill: (${a}) - No such process`);
      if (c.user !== 'root' && p.user !== c.user) return bad(`bash: kill: (${a}) - Operation not permitted`);
      c.m.kill(p.pid, force);
    }
    return ok();
  },
  pkill(args, c) {
    const { f, rest } = opts(args);
    const rx = re(rest[0] ?? '$^', true);
    const l = c.m.procs.filter((p) => p.pid !== 1 && rx.test(f.has('f') ? p.cmd : p.cmd.split(' ')[0]!));
    for (const p of l) {
      if (c.user !== 'root' && p.user !== c.user) return bad(`pkill: killing pid ${p.pid} failed: Operation not permitted`);
      c.m.kill(p.pid, f.has('9'));
    }
    return { out: '', err: '', code: l.length ? 0 : 1 };
  },
  lsof(args, c) {
    const rows = [['COMMAND', 'PID', 'USER', 'SIZE/OFF', 'NLINK', 'NAME']];
    const a = args.join(' ');
    const port = /-i\s*(?:tcp)?:(\d+)/i.exec(a)?.[1];
    if (port) {
      for (const l of c.m.listeners.filter((x) => x.port === Number(port))) rows.push([l.name, String(l.pid), c.m.procs.find((p) => p.pid === l.pid)?.user ?? '?', '0t0', '1', `TCP ${l.addr}:${l.port} (LISTEN)`]);
    } else {
      const ghosts = new Set(c.m.ghosts().map((g) => g.node));
      for (const p of c.m.procs)
        for (const o of p.open ?? []) {
          if (c.user !== 'root' && p.user !== c.user) continue;
          const gone = ghosts.has(o.node);
          if ((a.includes('+L1') && !gone) || (args.some((x) => x.startsWith('/')) && !args.includes(o.path))) continue;
          rows.push([p.cmd.split(' ')[0]!.split('/').pop()!, String(p.pid), p.user, String(c.m.size(o.node)), gone ? '0' : '1', o.path + (gone ? ' (deleted)' : '')]);
        }
    }
    return rows.length > 1 ? ok(join(table(rows, [1, 3, 4]))) : { out: '', err: '', code: 1 };
  },

  // ---------- systemd ----------
  systemctl(args, c) {
    const { f, v, rest } = opts(args, ['state', 'n', 'type']);
    const [verb = 'list-units', ...units] = rest;
    const m = c.m;
    if (verb === 'daemon-reload') {
      const r = needRoot(c, 'systemctl daemon-reload');
      if (r) return r;
      m.daemonReload();
      return ok();
    }
    if (verb === 'list-units' || verb === '--failed') {
      const failed = f.has('failed') || v['state'] === 'failed';
      const rows = [...m.services].filter(([, s]) => (failed ? s.state === 'failed' : s.state !== 'inactive')).map(([n, s]) => [unitName(n), 'loaded', s.state, s.state === 'failed' ? 'failed' : n.endsWith('.timer') ? 'waiting' : 'running', Machine.parseUnit(s.loaded)['Unit.Description'] ?? n]);
      return ok(join([...table([['UNIT', 'LOAD', 'ACTIVE', 'SUB', 'DESCRIPTION'], ...rows]), '', `${rows.length} loaded units listed.`]));
    }
    if (verb === 'list-timers') {
      const rows = [...m.services].filter(([n, s]) => n.endsWith('.timer') && (s.state === 'active' || f.has('all'))).map(([n, s]) => [Machine.parseUnit(s.loaded)['Timer.OnCalendar'] ?? '-', n, (Machine.parseUnit(s.loaded)['Timer.Unit'] ?? n.replace(/timer$/, 'service'))]);
      return ok(join([...table([['SCHEDULE', 'UNIT', 'ACTIVATES'], ...rows]), '', `${rows.length} timers listed.`]));
    }
    const verbs = ['status', 'start', 'stop', 'restart', 'try-restart', 'reload', 'reload-or-restart', 'enable', 'disable', 'is-active', 'is-enabled', 'is-failed', 'reset-failed', 'cat', 'show', 'edit', 'mask', 'unmask', 'kill'];
    if (!verbs.includes(verb)) return bad(`Unknown command verb '${verb}'.`);
    if (!units.length) return bad('Too few arguments.');
    const acc = ok();
    for (const u of units) {
      const key = unitKey(u);
      const s = m.services.get(key);
      if (!s) {
        const there = !!m.get(m.unitPath(key));
        return bad(verb === 'status' ? `Unit ${unitName(key)} could not be found.${there ? ' The file exists, but systemd has not read it yet.' : ''}` : `Failed to ${verb} ${unitName(key)}: Unit ${unitName(key)} not found.${there ? ' Run systemctl daemon-reload first.' : ''}`, verb === 'status' ? 4 : 5);
      }
      const unit = Machine.parseUnit(s.loaded);
      const stale = m.read(m.unitPath(key)) !== s.loaded;
      const warn = stale ? `Warning: The unit file, source configuration file or drop-ins of ${unitName(key)} changed on disk. Run 'systemctl daemon-reload' to reload units.\n` : '';
      if (verb === 'status') {
        const [res, st] = (s.result ?? '').split('|');
        const active = s.state === 'active' ? (key.endsWith('.timer') ? 'active (waiting)' : 'active (running)') : s.state === 'failed' ? `failed (Result: ${res})` : 'inactive (dead)';
        const p = m.procs.find((x) => x.pid === s.pid);
        acc.err += warn;
        acc.out += join([
          `● ${unitName(key)} - ${unit['Unit.Description'] ?? key}`,
          `     Loaded: loaded (${m.unitPath(key)}; ${s.enabled ? 'enabled' : 'disabled'})`,
          `     Active: ${active} since ${iso(s.since)} UTC`,
          ...(p ? [`   Main PID: ${p.pid} (${p.cmd.split(' ')[0]!.split('/').pop()})`] : s.state === 'failed' && st ? [`    Process: ExecStart=${unit['Service.ExecStart']} (code=exited, status=${st})`] : []),
          ...(m.journal.some((j) => j.unit === key) ? ['', ...m.journal.filter((j) => j.unit === key).slice(-Number(v['n'] ?? 6)).map((j) => journalLine(m, j))] : []),
        ]);
        acc.code = s.state === 'active' ? 0 : 3;
        continue;
      }
      if (verb === 'is-active' || verb === 'is-enabled' || verb === 'is-failed') {
        const val = verb === 'is-enabled' ? (s.enabled ? 'enabled' : 'disabled') : s.state;
        if (!f.has('quiet') && !f.has('q')) acc.out += val + '\n';
        acc.code = val === 'active' || val === 'enabled' || (verb === 'is-failed' && val === 'failed') ? 0 : verb === 'is-active' ? 3 : 1;
        continue;
      }
      if (verb === 'cat') {
        acc.out += `# ${m.unitPath(key)}\n${m.read(m.unitPath(key))}`;
        continue;
      }
      const no = needRoot(c, `Failed to ${verb} ${unitName(key)}`);
      if (no) return no;
      const launch = () => {
        acc.err += warn;
        if (!m.start(key)) {
          acc.code = 1;
          acc.err += `Job for ${unitName(key)} failed because the control process exited with error code.\nSee "systemctl status ${unitName(key)}" and "journalctl -xeu ${unitName(key)}" for details.\n`;
        }
      };
      if (verb === 'start') launch();
      else if (verb === 'stop') m.stop(key);
      else if (verb === 'reload' && m.reloads[key] && s.state === 'active') {
        const error = m.reloads[key](m);
        if (error) return bad(`Job for ${unitName(key)} failed.\n${error}`);
        m.log(key, 'systemd', 1, `Reloaded ${unitName(key)}.`);
      }
      else if (verb === 'restart' || verb === 'reload' || verb === 'reload-or-restart' || verb === 'try-restart') {
        m.stop(key);
        launch();
      } else if (verb === 'reset-failed') {
        if (s.state === 'failed') s.state = 'inactive';
      } else if (verb === 'enable') {
        if (!unit['Install.WantedBy']) return bad(`The unit files have no installation config (WantedBy= in the [Install] section).\nThis means they are not meant to be enabled.`);
        s.enabled = true;
        acc.err += `Created symlink /etc/systemd/system/${unit['Install.WantedBy']}.wants/${unitName(key)} → ${m.unitPath(key)}.\n`;
        if (f.has('now')) launch();
      } else if (verb === 'disable') {
        s.enabled = false;
        if (f.has('now')) m.stop(key);
      } else return bad(`Unknown command verb '${verb}'.`);
    }
    return acc;
  },
  journalctl(args, c) {
    const { f, v, rest } = opts(args, ['u', 'n', 'p', 'since', 'S', 'unit', 'priority', 'lines', 'g', 'grep']);
    if (rest.length) return bad(`Failed to add match '${rest[0]}': Invalid argument`);
    let l = c.m.journal;
    const u = v['u'] ?? v['unit'];
    if (u) l = l.filter((j) => j.unit === unitKey(u));
    if (v['p'] ?? v['priority']) l = l.filter((j) => j.err);
    const g = v['g'] ?? v['grep'];
    if (g) l = l.filter((j) => re(g, true, 'i').test(j.msg));
    if (f.has('r')) l = [...l].reverse();
    const n = Number(v['n'] ?? v['lines'] ?? (f.has('e') ? 1000 : Infinity));
    if (isFinite(n)) l = f.has('r') ? l.slice(0, n) : l.slice(-n);
    return ok(l.length ? join(l.map((j) => journalLine(c.m, j))) : '-- No entries --\n');
  },

  // ---------- network ----------
  ss(args, c) {
    const a = args.join('');
    const rows = c.m.listeners.slice().sort((x, y) => x.port - y.port).map((l) => ['LISTEN', '0', '511', `${l.addr}:${l.port}`, '0.0.0.0:*', a.includes('p') && (c.user === 'root' || c.m.procs.find((p) => p.pid === l.pid)?.user === c.user) ? `users:(("${l.name}",pid=${l.pid},fd=3))` : '']);
    return ok(join(table([['State', 'Recv-Q', 'Send-Q', 'Local Address:Port', 'Peer Address:Port', 'Process'], ...rows], [1, 2, 3, 4])));
  },
  netstat: (a, c) => commands['ss']!(a, c),
  curl(args, c) {
    const { f, v, rest } = opts(args, ['o', 'w', 'm', 'max-time', 'H', 'X', 'd', 'connect-timeout']);
    const url = /^(?:(https?):\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/.exec(rest[0] ?? '');
    if (!url) return bad("curl: try 'curl --help' for more information", 2);
    const port = Number(url[3] ?? (url[1] === 'https' ? 443 : 80));
    const r = c.m.http(url[2]!, port, url[4] ?? '/');
    const loud = !f.has('s') || f.has('S');
    const fail = (code: number, msg: string) => ({ out: v['w'] ? v['w'].replace(/%\{http_code\}/g, '000').replace(/\\n/g, '\n') : '', err: loud ? `curl: (${code}) ${msg}\n` : '', code });
    if (r === 'dns') return fail(6, `Could not resolve host: ${url[2]}`);
    if (r === 'refused') return fail(7, `Failed to connect to ${url[2]} port ${port}: Connection refused`);
    if (r === 'timeout') return fail(28, `Failed to connect to ${url[2]} port ${port}: Connection timed out`);
    if ((f.has('f') || f.has('fail')) && r.status >= 400) return fail(22, `The requested URL returned error: ${r.status}`);
    const head = f.has('i') || f.has('I') || f.has('head') ? `HTTP/1.1 ${r.status} ${{ 200: 'OK', 404: 'Not Found', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable' }[r.status] ?? ''}\ncontent-type: application/json\n\n` : '';
    let body = head + (f.has('I') || f.has('head') ? '' : r.body);
    if (v['o']) {
      const e = c.sh.writeFor(v['o'], body, false, c.user);
      if (e) return bad(`curl: (23) ${e}`, 23);
      body = '';
    }
    return ok(body + (v['w'] ?? '').replace(/%\{http_code\}/g, String(r.status)).replace(/\\n/g, '\n'));
  },
  dig(args, c) {
    const short = args.includes('+short');
    const host = args.find((a) => !/^[+@-]/.test(a) && !/^(A|AAAA|MX|NS|CNAME)$/.test(a)) ?? '';
    const ip = c.m.dns[host];
    if (short) return ok(ip ? ip + '\n' : '');
    return ok(join([`;; ->>HEADER<<- opcode: QUERY, status: ${ip ? 'NOERROR' : 'NXDOMAIN'}`, ';; QUESTION SECTION:', `;${host}.\t\tIN\tA`, ...(ip ? ['', ';; ANSWER SECTION:', `${host}.\t60\tIN\tA\t${ip}`] : []), '', ';; SERVER: 127.0.0.53#53']));
  },
  nslookup: (a, c) => commands['dig']!(a, c),
  getent(args, c) {
    const [db, key] = args;
    const u = [...c.m.users.values()].map((x) => [x.name, `${x.name}:x:${x.uid}:${c.m.groups.get(x.group)?.gid}::${x.home}:${x.shell}`]);
    const g = [...c.m.groups].map(([n, x]) => [n, `${n}:x:${x.gid}:${[...x.members].join(',')}`]);
    if (db === 'hosts' && key) {
      const ip = c.m.resolve(key);
      return ip ? ok(`${ip.padEnd(15)} ${key}\n`) : { out: '', err: '', code: 2 };
    }
    const rows = (db === 'passwd' ? u : db === 'group' ? g : []).filter(([n]) => !key || n === key);
    return rows.length ? ok(join(rows.map((r) => r[1]!))) : { out: '', err: '', code: 2 };
  },
  ping(args, c) {
    const host = opts(args, ['c', 'W', 'i']).rest[0] ?? '';
    const ip = c.m.resolve(host);
    if (!ip) return bad(`ping: ${host}: Name or service not known`, 2);
    const up = ip.startsWith('127.') || ip === c.m.ip || Object.keys(c.m.remote).some((k) => k.startsWith(ip + ':'));
    return { out: `PING ${host} (${ip}) 56(84) bytes of data.\n${up ? `64 bytes from ${ip}: icmp_seq=1 ttl=64 time=0.41 ms\n` : ''}\n--- ${host} ping statistics ---\n1 packets transmitted, ${up ? 1 : 0} received, ${up ? 0 : 100}% packet loss\n`, err: '', code: up ? 0 : 1 };
  },
  ip(args, c) {
    if (/^r/.test(args[0] ?? '')) return ok(`default via 10.20.1.1 dev eth0\n10.20.1.0/24 dev eth0 proto kernel scope link src ${c.m.ip}\n`);
    return ok(`1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536\n    inet 127.0.0.1/8 scope host lo\n2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500\n    inet ${c.m.ip}/24 brd 10.20.1.255 scope global eth0\n`);
  },
  sshd(args, c) {
    if (c.user !== 'root') return bad('sshd: no hostkeys available -- exiting. Run it with sudo.');
    if (!args.includes('-t') && !args.includes('-T')) return bad('sshd: the practice terminal supports sshd -t and sshd -T');
    const { values, error } = sshConfig(c.m);
    if (error) return bad(error, 255);
    return ok(args.includes('-T') ? join(Object.entries(values).map(([k, x]) => `${k} ${x}`)) : '');
  },

  // ---------- users ----------
  sudo(args, c) {
    if (!c.m.sudoers.has(c.user) && !c.m.groupsOf(c.user).includes('sudo')) return bad(`${c.user} is not in the sudoers file.`);
    let user = 'root';
    const a = [...args];
    while (a[0]?.startsWith('-')) {
      const x = a.shift()!;
      if (x === '-u') user = a.shift() ?? 'root';
      else if (x === '-i' || x === '-s') return ok('Open a root shell only when you need one. On this machine, put sudo in front of each command so every step is recorded.\n');
      else if (x === '-l') return ok(`User ${c.user} may run the following commands on ${c.m.hostname}:\n    (ALL : ALL) ALL\n`);
    }
    if (!c.m.users.has(user)) return bad(`sudo: unknown user ${user}`);
    if (!a.length) return bad('usage: sudo [-u user] command');
    if (a[0] === 'cd') return bad('sudo: cd: command not found (cd belongs to the shell, so sudo cannot run it)');
    c.m.log('sudo', 'sudo', 2099, `${c.user} : USER=${user} ; COMMAND=${a.join(' ')}`);
    return c.sh.call(a, c.stdin, c.tty, user);
  },
  whoami: (_, c) => ok(c.user + '\n'),
  id(args, c) {
    const name = args.find((a) => !a.startsWith('-')) ?? c.user;
    const u = c.m.users.get(name);
    if (!u) return bad(`id: '${name}': no such user`);
    const gs = c.m.groupsOf(name);
    if (args.some((a) => /^-G?n$|^-nG$|^-Gn$/.test(a))) return ok(gs.join(' ') + '\n');
    return ok(`uid=${u.uid}(${name}) gid=${c.m.groups.get(u.group)!.gid}(${u.group}) groups=${gs.map((g) => `${c.m.groups.get(g)!.gid}(${g})`).join(',')}\n`);
  },
  groups(args, c) {
    const n = args[0] ?? c.user;
    return c.m.users.has(n) ? ok((args[0] ? `${n} : ` : '') + c.m.groupsOf(n).join(' ') + '\n') : bad(`groups: '${n}': no such user`);
  },
  groupadd(args, c) {
    const r = needRoot(c, 'groupadd');
    const n = opts(args, ['g']).rest[0];
    if (r) return r;
    if (!n) return bad('Usage: groupadd [options] GROUP', 2);
    if (c.m.groups.has(n)) return bad(`groupadd: group '${n}' already exists`, 9);
    c.m.addGroup(n);
    return ok();
  },
  useradd(args, c) {
    const r = needRoot(c, 'useradd');
    if (r) return r;
    const { f, v, rest } = opts(args, ['s', 'G', 'd', 'g', 'c', 'u', 'shell', 'groups', 'home-dir']);
    const n = rest[0];
    if (!n) return bad('Usage: useradd [options] LOGIN', 2);
    if (c.m.users.has(n)) return bad(`useradd: user '${n}' already exists`, 9);
    const gs = (v['G'] ?? v['groups'] ?? '').split(',').filter(Boolean);
    for (const g of gs) if (!c.m.groups.has(g)) return bad(`useradd: group '${g}' does not exist`, 6);
    const home = v['d'] ?? v['home-dir'] ?? `/home/${n}`;
    const had = !!c.m.get(home);
    c.m.addUser(n, undefined, home, v['s'] ?? v['shell'] ?? (f.has('r') || f.has('system') ? '/usr/sbin/nologin' : '/bin/sh'));
    if (!had && !f.has('m') && !f.has('create-home')) {
      const [d, name] = c.m.parent(home);
      d!.kids.delete(name);
    }
    for (const g of gs) c.m.groups.get(g)!.members.add(n);
    return ok();
  },
  usermod(args, c) {
    const r = needRoot(c, 'usermod');
    if (r) return r;
    const { f, v, rest } = opts(args, ['G', 's', 'd', 'shell', 'groups']);
    const u = c.m.users.get(rest[0] ?? '');
    if (!u) return bad(`usermod: user '${rest[0] ?? ''}' does not exist`, 6);
    const gs = v['G'] ?? v['groups'];
    if (gs !== undefined) {
      const list = gs.split(',').filter(Boolean);
      for (const g of list) if (!c.m.groups.has(g)) return bad(`usermod: group '${g}' does not exist`, 6);
      if (!f.has('a') && !f.has('append')) for (const g of c.m.groups.values()) g.members.delete(u.name);
      for (const g of list) c.m.groups.get(g)!.members.add(u.name);
    }
    if (v['s'] ?? v['shell']) u.shell = (v['s'] ?? v['shell'])!;
    if (f.has('L') || f.has('lock')) u.locked = true;
    if (f.has('U') || f.has('unlock')) u.locked = false;
    return ok();
  },
  passwd(args, c) {
    const r = needRoot(c, 'passwd');
    if (r) return r;
    const { f, rest } = opts(args);
    const u = c.m.users.get(rest[0] ?? '');
    if (!u || (!f.has('l') && !f.has('u') && !f.has('S'))) return bad('passwd: the practice terminal supports -l, -u and -S with a user name');
    if (f.has('S')) return ok(`${u.name} ${u.locked ? 'L' : 'P'} 2026-12-01 0 99999 7 -1\n`);
    u.locked = f.has('l');
    return ok('passwd: password changed.\n');
  },
  gpasswd(args, c) {
    const r = needRoot(c, 'gpasswd');
    if (r) return r;
    const { v, rest } = opts(args, ['d', 'a']);
    const g = c.m.groups.get(rest[0] ?? '');
    if (!g) return bad(`gpasswd: group '${rest[0] ?? ''}' does not exist`, 3);
    const who = v['d'] ?? v['a'] ?? '';
    if (!c.m.users.has(who)) return bad(`gpasswd: user '${who}' does not exist`, 3);
    if (v['d'] && !g.members.delete(who)) return bad(`gpasswd: user '${who}' is not a member of '${rest[0]}'`, 3);
    if (v['a']) g.members.add(who);
    return ok(v['d'] ? `Removing user ${who} from group ${rest[0]}\n` : `Adding user ${who} to group ${rest[0]}\n`);
  },

  // ---------- shell helpers ----------
  bash(args, c) {
    const i = args.indexOf('-c');
    if (i >= 0) return c.sh.script(args[i + 1] ?? '', ['bash', ...args.slice(i + 2)], c.user, c.cwd);
    const n = args.filter((a) => !a.startsWith('-'));
    if (args.includes('-n')) {
      c.sh.readFor(n[0] ?? '', c.user);
      return ok();
    }
    return n[0] ? c.sh.script(c.sh.readFor(n[0], c.user), n, c.user, c.cwd) : ok();
  },
  sh: (a, c) => commands['bash']!(a, c),
  source: (a, c) => {
    for (const l of lines(c.sh.readFor(a[0] ?? '', c.user))) {
      const m = /^\s*(?:export\s+)?([A-Za-z_]\w*)=["']?(.*?)["']?\s*$/.exec(l);
      if (m) c.env[m[1]!] = m[2]!;
    }
    return ok();
  },
  '.': (a, c) => commands['source']!(a, c),
  export: (a, c) => {
    for (const x of a) {
      const i = x.indexOf('=');
      if (i > 0) c.env[x.slice(0, i)] = x.slice(i + 1);
    }
    return ok();
  },
  unset: (a, c) => (a.forEach((k) => delete c.env[k]), ok()),
  env: (_, c) => ok(join(Object.entries(c.env).filter(([k]) => !k.startsWith('__')).map(([k, v]) => `${k}=${v}`))),
  '[': (a, c) => {
    if (a[a.length - 1] !== ']') return bad("bash: [: missing `]'", 2);
    return { out: '', err: '', code: test(a.slice(0, -1), c) ? 0 : 1 };
  },
  '[[': (a, c) => ({ out: '', err: '', code: test(a.slice(0, -1), c) ? 0 : 1 }),
  test: (a, c) => ({ out: '', err: '', code: test(a, c) ? 0 : 1 }),
  sleep: (a, c) => ((c.m.now += (parseFloat(a[0] ?? '0') || 0) * 1000), ok()),
  date: (a, c) => {
    const d = new Date(c.m.now).toISOString();
    const f = a.find((x) => x.startsWith('+'));
    return ok((f ? f.slice(1).replace(/%F/g, d.slice(0, 10)).replace(/%T/g, d.slice(11, 19)).replace(/%Y/g, d.slice(0, 4)).replace(/%m/g, d.slice(5, 7)).replace(/%d/g, d.slice(8, 10)).replace(/%H/g, d.slice(11, 13)).replace(/%M/g, d.slice(14, 16)).replace(/%S/g, d.slice(17, 19)) : `${iso(c.m.now)} UTC`) + '\n');
  },
  hostname: (_, c) => ok(c.m.hostname + '\n'),
  hostnamectl: (_, c) => ok(` Static hostname: ${c.m.hostname}\n  Virtualization: practice\nOperating System: Practice Linux (Ubuntu-style)\n`),
  uname: (a, c) => ok(a.includes('-a') ? `Linux ${c.m.hostname} 6.14.0-practice x86_64 GNU/Linux\n` : a.includes('-r') ? '6.14.0-practice\n' : 'Linux\n'),
  uptime: (_, c) => ok(` ${iso(c.m.now).slice(11)} up ${Math.floor((c.m.now - c.m.boot) / 864e5)} days, 1 user, load average: 0.08, 0.11, 0.09\n`),
  free: () => ok('               total        used        free   available\nMem:           3.8Gi       1.1Gi       2.1Gi       2.7Gi\nSwap:             0B          0B          0B\n'),
  nproc: () => ok('2\n'),
  which: (a) => {
    const hit = a.filter((x) => Object.hasOwn(commands, x));
    return { out: join(hit.map((x) => `/usr/bin/${x}`)), err: '', code: hit.length === a.length ? 0 : 1 };
  },
  basename: (a) => ok((a[0] ?? '').replace(/\/$/, '').split('/').pop()!.replace(a[1] ?? '\u0000', '') + '\n'),
  dirname: (a) => ok(((a[0] ?? '').replace(/\/?[^/]*\/?$/, '') || (a[0]?.startsWith('/') ? '/' : '.')) + '\n'),
  seq: (a) => {
    const [lo, hi] = a.length > 1 ? [Number(a[0]), Number(a[a.length - 1])] : [1, Number(a[0])];
    return ok(join(Array.from({ length: Math.min(1000, Math.max(0, hi - lo + 1)) }, (_, i) => String(lo + i))));
  },
  history: (_, c) => ok(join(c.sh.history.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`))),
  clear: (_, c) => ((c.sh.request = { kind: 'clear' }), ok()),
  man: (a) => {
    const n = a[a.length - 1] ?? '';
    const p = MAN[n];
    return p ? ok(`${n} - ${p[0]}\nFull manual: https://man7.org/linux/man-pages/man${p[1]}/${n}.${p[1]}.html\n`) : bad(`No manual entry for ${n || 'that'} on this machine. Type help to list the commands.`, 16);
  },
  help: () => ok('This practice machine supports:\n' + Object.keys(commands).filter((x) => /^[a-z]/.test(x)).sort().join('  ') + '\n\nIt also supports pipes, redirects, variables, for, while and if.\nnano FILE opens the editor. Tab completes names. The up arrow repeats commands.\n'),
};

/** Read and validate /etc/ssh/sshd_config. The first value for a keyword wins, as in OpenSSH. */
export function sshConfig(m: Machine): { values: Record<string, string>; error: string } {
  const values: Record<string, string> = {};
  const yesNo = ['passwordauthentication', 'pubkeyauthentication', 'x11forwarding', 'kbdinteractiveauthentication', 'usepam'];
  const known = [...yesNo, 'port', 'permitrootlogin', 'maxauthtries', 'allowgroups', 'allowusers', 'clientaliveinterval', 'subsystem', 'include', 'loglevel'];
  let error = '';
  lines(m.read('/etc/ssh/sshd_config')).forEach((raw, i) => {
    const l = raw.replace(/#.*/, '').trim();
    if (!l || error) return;
    const [k, ...rest] = l.split(/\s+/) as [string, ...string[]];
    const key = k.toLowerCase();
    const val = rest.join(' ');
    const at = `/etc/ssh/sshd_config line ${i + 1}`;
    if (!known.includes(key)) error = `/etc/ssh/sshd_config: line ${i + 1}: Bad configuration option: ${k}`;
    else if (!val) error = `${at}: missing argument.`;
    else if (yesNo.includes(key) && !['yes', 'no'].includes(val)) error = `${at}: unsupported option "${val}".`;
    else if (key === 'permitrootlogin' && !['yes', 'no', 'prohibit-password', 'forced-commands-only'].includes(val)) error = `${at}: unsupported option "${val}".`;
    values[key] ??= val;
  });
  return { values, error };
}
export type { DirNode };
