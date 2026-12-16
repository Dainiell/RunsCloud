/** A small POSIX-style shell: quoting, variables, pipes, redirects, globs, loops, conditions and scripts. */
import { Machine, SimError, type DirNode } from './machine';
import { commands } from './commands';

export type Result = { out: string; err: string; code: number };
export type Ctx = {
  m: Machine;
  sh: Shell;
  user: string;
  cwd: string;
  stdin: string;
  tty: boolean;
  env: Record<string, string>;
};
export type Command = (args: string[], ctx: Ctx) => Result;

export const ok = (out = ''): Result => ({ out, err: '', code: 0 });
export const bad = (err: string, code = 1): Result => ({ out: '', err: err.endsWith('\n') ? err : err + '\n', code });

type Seg = { q: '' | "'" | '"'; s: string };
type Tok = { t: 'w'; segs: Seg[] } | { t: 'op'; v: string } | { t: 'here'; body: string; expand: boolean };
type Redir = { fd: 0 | 1 | 2 | 3; op: '<' | '>' | '>>' | 'here' | 'dup'; word?: Seg[]; body?: string; expand?: boolean };
type Cmd =
  | { k: 'simple'; words: Seg[][]; redirs: Redir[] }
  | { k: 'for'; name: string; items: Seg[][]; body: List }
  | { k: 'if'; arms: { cond: List; body: List }[]; other?: List }
  | { k: 'while'; cond: List; body: List; redirs: Redir[] };
type List = { op: '' | '&&' | '||'; pipe: Cmd[]; neg: boolean }[];

/** Thrown when input ends inside a quote, loop or here-document. The terminal then shows a `>` prompt. */
export class Incomplete extends Error {}

const raw = (segs: Seg[]) => segs.map((s) => s.s).join('');

function lex(src: string): Tok[] {
  const toks: Tok[] = [];
  const pending: { tok: Extract<Tok, { t: 'here' }>; end: string }[] = [];
  let i = 0;
  let segs: Seg[] | null = null;
  const push = (q: Seg['q'], s: string) => {
    segs ??= [];
    const last = segs[segs.length - 1];
    if (last && last.q === q && q !== "'") last.s += s;
    else segs.push({ q, s });
  };
  const flush = () => {
    if (segs) toks.push({ t: 'w', segs });
    segs = null;
  };
  const balanced = (start: number): number => {
    let depth = 0;
    for (let j = start; j < src.length; j++) {
      if (src[j] === "'") {
        j = src.indexOf("'", j + 1);
        if (j < 0) throw new Incomplete();
      } else if (src[j] === '(') depth++;
      else if (src[j] === ')' && --depth === 0) return j;
    }
    throw new Incomplete();
  };
  while (i < src.length) {
    const c = src[i]!;
    if (c === '\\') {
      if (i + 1 >= src.length) throw new Incomplete();
      if (src[i + 1] !== '\n') push("'", src[i + 1]!);
      i += 2;
    } else if (c === "'") {
      const e = src.indexOf("'", i + 1);
      if (e < 0) throw new Incomplete();
      push("'", src.slice(i + 1, e));
      i = e + 1;
    } else if (c === '"') {
      let s = '';
      i++;
      while (i < src.length && src[i] !== '"') {
        if (src[i] === '\\' && '$"\\`'.includes(src[i + 1] ?? ' ')) {
          if (s) push('"', s);
          s = '';
          push("'", src[i + 1]!);
          i += 2;
        } else if (src[i] === '$' && src[i + 1] === '(') {
          const e = balanced(i + 1);
          s += src.slice(i, e + 1);
          i = e + 1;
        } else s += src[i++];
      }
      if (i >= src.length) throw new Incomplete();
      push('"', s);
      i++;
    } else if (c === '$' && src[i + 1] === '(') {
      const e = balanced(i + 1);
      push('', src.slice(i, e + 1));
      i = e + 1;
    } else if (c === '#' && !segs) {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '\n') {
      flush();
      i++;
      for (const p of pending.splice(0)) {
        const lines: string[] = [];
        for (;;) {
          if (i >= src.length) throw new Incomplete();
          let e = src.indexOf('\n', i);
          if (e < 0) e = src.length;
          const line = src.slice(i, e);
          i = e + 1;
          if (line === p.end) break;
          lines.push(line);
        }
        p.tok.body = lines.length ? lines.join('\n') + '\n' : '';
      }
      toks.push({ t: 'op', v: '\n' });
    } else if (c === ' ' || c === '\t') {
      flush();
      i++;
    } else {
      const op = /^(2>&1|&>|2>>|2>|>>|>&2|1>&2|>|<<|<|&&|\|\||;;|\||;|&)/.exec(src.slice(i))?.[0];
      if (op && !(/^[12]/.test(op) && segs)) {
        flush();
        i += op.length;
        if (op === '<<') {
          const m = /^-?\s*(?:'([^']+)'|"([^"]+)"|([\w.-]+))/.exec(src.slice(i));
          if (!m) throw new Incomplete();
          i += m[0].length;
          const tok: Extract<Tok, { t: 'here' }> = { t: 'here', body: '', expand: !!m[3] };
          toks.push(tok);
          pending.push({ tok, end: m[1] ?? m[2] ?? m[3]! });
        } else toks.push({ t: 'op', v: op });
      } else {
        push('', c);
        i++;
      }
    }
  }
  flush();
  if (pending.length) throw new Incomplete();
  return toks;
}

class Parser {
  p = 0;
  constructor(private t: Tok[]) {}
  private peek() {
    return this.t[this.p];
  }
  private isOp(...v: string[]) {
    const k = this.peek();
    return k?.t === 'op' && v.includes(k.v);
  }
  private kw(...v: string[]) {
    const k = this.peek();
    return k?.t === 'w' && k.segs.every((s) => s.q === '') && v.includes(raw(k.segs));
  }
  private skip() {
    while (this.isOp(';', '\n', '&')) this.p++;
  }
  private need(word: string) {
    if (!this.peek()) throw new Incomplete();
    if (!this.kw(word)) throw new SimError(`syntax error: expected \`${word}'`);
    this.p++;
  }
  list(...end: string[]): List {
    const out: List = [];
    let op: '' | '&&' | '||' = '';
    for (;;) {
      this.skip();
      if (!this.peek()) {
        if (end.length) throw new Incomplete();
        return out;
      }
      if (end.length && this.kw(...end)) return out;
      const pipe: Cmd[] = [];
      let neg = false;
      if (this.kw('!')) {
        neg = true;
        this.p++;
      }
      pipe.push(this.command());
      while (this.isOp('|')) {
        this.p++;
        while (this.isOp('\n')) this.p++;
        if (!this.peek()) throw new Incomplete();
        pipe.push(this.command());
      }
      out.push({ op, pipe, neg });
      op = '';
      const k = this.peek();
      if (k?.t === 'op' && (k.v === '&&' || k.v === '||')) {
        op = k.v;
        this.p++;
        while (this.isOp('\n')) this.p++;
        if (!this.peek()) throw new Incomplete();
      } else if (k && !this.isOp(';', '\n', '&')) {
        throw new SimError(`syntax error near unexpected token \`${k.t === 'op' ? k.v : k.t === 'w' ? raw(k.segs) : '<<'}'`);
      }
    }
  }
  private command(): Cmd {
    if (this.kw('for')) {
      this.p++;
      const n = this.peek();
      if (n?.t !== 'w') throw new Incomplete();
      this.p++;
      while (this.isOp('\n')) this.p++;
      this.need('in');
      const items: Seg[][] = [];
      while (this.peek()?.t === 'w') items.push((this.t[this.p++] as { segs: Seg[] }).segs);
      this.skip();
      this.need('do');
      const body = this.list('done');
      this.need('done');
      return { k: 'for', name: raw(n.segs), items, body };
    }
    if (this.kw('while')) {
      this.p++;
      const cond = this.list('do');
      this.need('do');
      const body = this.list('done');
      this.need('done');
      return { k: 'while', cond, body, redirs: this.redirs() };
    }
    if (this.kw('if')) {
      this.p++;
      const arms: { cond: List; body: List }[] = [];
      let other: List | undefined;
      for (;;) {
        const cond = this.list('then');
        this.need('then');
        arms.push({ cond, body: this.list('elif', 'else', 'fi') });
        if (this.kw('elif')) {
          this.p++;
          continue;
        }
        if (this.kw('else')) {
          this.p++;
          other = this.list('fi');
        }
        this.need('fi');
        return { k: 'if', arms, other };
      }
    }
    const words: Seg[][] = [];
    const redirs: Redir[] = [];
    for (;;) {
      const k = this.peek();
      if (k?.t === 'w') {
        words.push(k.segs);
        this.p++;
        continue;
      }
      const r = this.redirs();
      if (!r.length) break;
      redirs.push(...r);
    }
    if (!words.length && !redirs.length) {
      const k = this.peek();
      if (!k) throw new Incomplete();
      throw new SimError(`syntax error near unexpected token \`${k.t === 'op' ? k.v.replace('\n', 'newline') : ''}'`);
    }
    return { k: 'simple', words, redirs };
  }
  private redirs(): Redir[] {
    const out: Redir[] = [];
    for (;;) {
      const k = this.peek();
      if (k?.t === 'here') {
        this.p++;
        out.push({ fd: 0, op: 'here', body: k.body, expand: k.expand });
      } else if (k?.t === 'op' && k.v === '2>&1') {
        this.p++;
        out.push({ fd: 2, op: 'dup' });
      } else if (k?.t === 'op' && (k.v === '>&2' || k.v === '1>&2')) {
        this.p++;
        out.push({ fd: 1, op: 'dup' });
      } else if (k?.t === 'op' && ['<', '>', '>>', '2>', '2>>', '&>'].includes(k.v)) {
        this.p++;
        const w = this.peek();
        if (w?.t !== 'w') throw new SimError("syntax error near unexpected token `newline'");
        this.p++;
        out.push({ fd: k.v === '<' ? 0 : k.v[0] === '2' ? 2 : k.v === '&>' ? 3 : 1, op: k.v === '<' ? '<' : k.v.endsWith('>>') ? '>>' : '>', word: w.segs });
      } else return out;
    }
  }
}

class Exit extends Error {
  constructor(public code: number, public partial: Result) {
    super();
  }
}

const globRe = (g: string) =>
  new RegExp('^' + g.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]') + '$');

export class Shell {
  env: Record<string, string>;
  cwd = '/home/ops';
  user = 'ops';
  code = 0;
  history: string[] = [];
  args: string[] = ['bash'];
  depth = 0;
  steps = 0;
  /** Set when a command asks the terminal to open the file editor or clear the screen. */
  request: { kind: 'edit'; path: string; user: string } | { kind: 'clear' } | null = null;

  constructor(public m: Machine) {
    this.env = { HOME: '/home/ops', USER: 'ops', PATH: '/usr/local/bin:/usr/bin:/bin', SHELL: '/bin/bash', EDITOR: 'nano' };
    m.runScript ??= (text, args, user) => this.script(text, args, user, '/');
  }

  /** Run one complete line of input. Throws Incomplete when more lines are needed. */
  run(line: string): Result {
    const toks = lex(line);
    let ast: List;
    try {
      ast = new Parser(toks).list();
    } catch (e) {
      if (e instanceof SimError) return (this.code = 2), bad(`bash: ${e.message}`, 2);
      throw e;
    }
    if (line.trim()) this.history.push(line);
    this.request = null;
    this.steps = 0;
    this.m.now += 4000;
    try {
      const r = this.list(ast, '', true);
      this.code = r.code;
      return r;
    } catch (e) {
      if (e instanceof Exit) return (this.code = e.code), e.partial;
      if (e instanceof SimError) return (this.code = 1), bad(e.message);
      throw e;
    }
  }

  /** Run a script in a child shell. */
  script(text: string, args: string[], user: string, cwd: string): Result {
    if (this.depth > 8) return bad('bash: maximum nesting depth reached');
    const child = new Shell(this.m);
    Object.assign(child, { env: { ...this.env }, cwd, user, args, depth: this.depth + 1, history: this.history });
    const toks = (() => {
      try {
        return new Parser(lex(text.replace(/\r/g, ''))).list();
      } catch (e) {
        if (e instanceof Incomplete) return 'unexpected end of file';
        if (e instanceof SimError) return e.message;
        throw e;
      }
    })();
    if (typeof toks === 'string') return bad(`${args[0]}: ${toks}`, 2);
    try {
      const r = child.list(toks, '', false);
      if (child.request) this.request = child.request;
      return r;
    } catch (e) {
      if (e instanceof Exit) return { ...e.partial, code: e.code };
      throw e;
    }
  }

  private list(l: List, stdin: string, tty: boolean): Result {
    const acc: Result = { out: '', err: '', code: this.code };
    for (const item of l) {
      if (item.op === '&&' && this.code !== 0) continue;
      if (item.op === '||' && this.code === 0) continue;
      if (++this.steps > 4000) throw new SimError('bash: stopped after 4000 commands (endless loop?)');
      let input = stdin;
      let code = 0;
      try {
        item.pipe.forEach((c, i) => {
          const last = i === item.pipe.length - 1;
          const r = this.exec(c, input, tty && last);
          acc.err += r.err;
          code = r.code;
          if (last) acc.out += r.out;
          else input = r.out;
        });
      } catch (e) {
        if (e instanceof Exit) {
          e.partial = { out: acc.out + e.partial.out, err: acc.err + e.partial.err, code: e.code };
        }
        throw e;
      }
      this.code = acc.code = item.neg ? (code ? 0 : 1) : code;
      if (this.env['__errexit'] && this.code && this.depth && !item.neg && item.op === '') throw new Exit(this.code, { ...acc });
    }
    return acc;
  }

  private exec(c: Cmd, stdin: string, tty: boolean): Result {
    const acc: Result = { out: '', err: '', code: 0 };
    const add = (r: Result) => {
      acc.out += r.out;
      acc.err += r.err;
      acc.code = r.code;
    };
    const guarded = (fn: () => void) => {
      try {
        fn();
      } catch (e) {
        if (e instanceof Exit) e.partial = { out: acc.out + e.partial.out, err: acc.err + e.partial.err, code: e.code };
        throw e;
      }
    };
    if (c.k === 'for') {
      guarded(() => {
        for (const v of c.items.flatMap((w) => this.expand(w))) {
          this.env[c.name] = v;
          add(this.list(c.body, stdin, false));
        }
      });
      return acc;
    }
    if (c.k === 'if') {
      guarded(() => {
        for (const a of c.arms) {
          const keep = this.env['__errexit'];
          delete this.env['__errexit'];
          const t = this.list(a.cond, stdin, false);
          if (keep) this.env['__errexit'] = keep;
          acc.out += t.out;
          acc.err += t.err;
          if (t.code === 0) return add(this.list(a.body, stdin, false));
        }
        if (c.other) add(this.list(c.other, stdin, false));
        else this.code = acc.code = 0;
      });
      return acc;
    }
    if (c.k === 'while') {
      const inR = c.redirs.find((r) => r.fd === 0);
      const text = inR?.word ? this.readFor(this.expand(inR.word)[0]!) : (inR?.body ?? stdin);
      const lines = text.split('\n');
      if (lines[lines.length - 1] === '') lines.pop();
      const first = c.cond[0]?.pipe[0];
      const rd = first?.k === 'simple' && first.words.map(raw).includes('read') ? first.words.map(raw) : null;
      guarded(() => {
        if (rd) {
          const names = rd.slice(rd.indexOf('read') + 1).filter((x) => !x.startsWith('-'));
          for (const line of lines) {
            const parts = line.trim().split(/\s+/);
            names.forEach((n, i) => (this.env[n] = i === names.length - 1 ? parts.slice(i).join(' ') : (parts[i] ?? '')));
            add(this.list(c.body, '', false));
          }
        } else while (this.list(c.cond, stdin, false).code === 0) add(this.list(c.body, stdin, false));
      });
      acc.code = 0;
      return acc;
    }
    // Leading assignments: NAME=value
    const words = [...c.words];
    const assigns: [string, string][] = [];
    while (words.length) {
      const w = words[0]!;
      const m = w[0]?.q === '' ? /^([A-Za-z_]\w*)=/.exec(w[0].s) : null;
      if (!m) break;
      assigns.push([m[1]!, this.expandText([{ q: '', s: w[0]!.s.slice(m[0].length) }, ...w.slice(1)])]);
      words.shift();
    }
    const argv = words.flatMap((w) => this.expand(w));
    if (!argv.length) {
      for (const [k, v] of assigns) this.env[k] = v;
      if (!c.redirs.length) return ok();
    }
    let input = stdin;
    for (const r of c.redirs) {
      if (r.op === 'here') input = r.expand ? this.expandText([{ q: '"', s: r.body! }]) : r.body!;
      if (r.op === '<') {
        try {
          input = this.readFor(this.expand(r.word!)[0]!);
        } catch (e) {
          return bad(`bash: ${(e as Error).message}`);
        }
      }
    }
    const hasOut = c.redirs.some((r) => r.op !== 'here' && r.op !== '<' && r.fd !== 2);
    const saved = { ...this.env };
    for (const [k, v] of assigns) this.env[k] = v;
    let res = argv.length ? this.call(argv, input, tty && !hasOut) : ok();
    if (assigns.length && argv[0] !== 'export') for (const [k] of assigns) (saved[k] === undefined ? delete this.env[k] : (this.env[k] = saved[k]!));
    // Redirections run as the shell's own user, so `sudo echo x > /etc/file` still fails.
    res = { ...res };
    const order = c.redirs.filter((r) => r.op !== 'here' && r.op !== '<');
    const errToOut = order.some((r) => r.fd === 2 && r.op === 'dup');
    if (order.some((r) => r.fd === 1 && r.op === 'dup')) {
      res.err += res.out;
      res.out = '';
    }
    if (errToOut) {
      res.out += res.err;
      res.err = '';
    }
    for (const r of order) {
      if (r.op === 'dup') continue;
      const path = this.expand(r.word!)[0] ?? '';
      const text = r.fd === 2 ? res.err : r.fd === 3 ? res.out + res.err : res.out;
      const e = this.writeFor(path, text, r.op === '>>');
      if (e) return { out: '', err: `${r.fd === 2 ? '' : res.err}bash: ${e}\n`, code: 1 };
      if (r.fd !== 2) res.out = '';
      if (r.fd !== 1) res.err = '';
    }
    return res;
  }

  readFor(path: string, user = this.user): string {
    const a = this.m.abs(path, this.cwd);
    if (a === '/dev/null') return '';
    const n = this.m.get(a);
    if (!this.m.reach(user, a)) throw new SimError(`${path}: Permission denied`);
    if (!n) throw new SimError(`${path}: No such file or directory`);
    if (n.t === 'd') throw new SimError(`${path}: Is a directory`);
    if (!this.m.can(user, n, 4)) throw new SimError(`${path}: Permission denied`);
    return this.m.read(a);
  }
  /** Returns an error message, or an empty string on success. */
  writeFor(path: string, text: string, append = false, user = this.user): string {
    const a = this.m.abs(path, this.cwd);
    if (a === '/dev/null') return '';
    if (!this.m.reach(user, a)) return `${path}: Permission denied`;
    const n = this.m.get(a);
    if (n?.t === 'd') return `${path}: Is a directory`;
    if (n ? !this.m.can(user, n, 2) : false) return `${path}: Permission denied`;
    const [dir] = this.m.parent(a);
    if (!dir) return `${path}: No such file or directory`;
    if (!n && !this.m.can(user, dir, 2)) return `${path}: Permission denied`;
    if (this.m.full() && text) return `${path}: No space left on device`;
    this.m.write(a, (append && n?.t === 'f' ? n.data : '') + text, n ? {} : { owner: user, group: this.m.users.get(user)?.group ?? user });
    return '';
  }

  /** Run one command by name, as the given user. */
  call(argv: string[], stdin = '', tty = false, user = this.user): Result {
    const [name, ...args] = argv as [string, ...string[]];
    const ctx: Ctx = { m: this.m, sh: this, user, cwd: this.cwd, stdin, tty, env: this.env };
    if (name === 'exit') {
      if (!this.depth) return ok('There is no outer shell to return to. Use Reset to start this machine again.\n');
      throw new Exit(args[0] === undefined ? this.code : Number(args[0]) || 0, ok());
    }
    if (name === 'set') {
      if (args[0]?.startsWith('-') && args[0].includes('e')) this.env['__errexit'] = '1';
      return ok();
    }
    if (name.includes('/')) {
      const a = this.m.abs(name, this.cwd);
      const n = this.m.get(a);
      if (!n) return bad(`bash: ${name}: No such file or directory`, 127);
      if (n.t === 'd') return bad(`bash: ${name}: Is a directory`, 126);
      if (!this.m.reach(user, a) || !this.m.can(user, n, 1)) return bad(`bash: ${name}: Permission denied`, 126);
      const base = a.split('/').pop()!;
      if (n.t === 'f' && n.data.startsWith('#!')) return this.script(n.data, [name, ...args], user, this.cwd);
      if (commands[base]) return commands[base]!(args, ctx);
      return bad(`bash: ${name}: cannot run this program in the practice terminal`, 126);
    }
    const cmd = Object.hasOwn(commands, name) ? commands[name] : undefined;
    if (!cmd) {
      for (const p of ['/usr/local/bin/', '/usr/bin/']) if (this.m.get(p + name)) return this.call([p + name, ...args], stdin, tty, user);
      return bad(`${name}: command not found`, 127);
    }
    try {
      return cmd(args, ctx);
    } catch (e) {
      if (e instanceof SimError) return bad(`${name}: ${e.message}`);
      throw e;
    }
  }

  // ---------- expansion ----------
  private variable(name: string): string {
    if (name === '?') return String(this.code);
    if (name === '#') return String(this.args.length - 1);
    if (name === '@' || name === '*') return this.args.slice(1).join(' ');
    if (name === '$') return '2099';
    if (/^\d+$/.test(name)) return this.args[Number(name)] ?? '';
    if (name === 'PWD') return this.cwd;
    return this.env[name] ?? '';
  }
  private subst(s: string): string {
    let out = '';
    let i = 0;
    while (i < s.length) {
      if (s[i] !== '$') {
        out += s[i++];
        continue;
      }
      const rest = s.slice(i);
      let m: RegExpExecArray | null;
      if (rest.startsWith('$((')) {
        const e = rest.indexOf('))');
        out += String(arith(rest.slice(3, e).replace(/\$?([A-Za-z_]\w*)/g, (_, n: string) => this.variable(n) || '0').replace(/\$(\d|#|\?)/g, (_, n: string) => this.variable(n) || '0')));
        i += e + 2;
      } else if (rest.startsWith('$(')) {
        let depth = 0;
        let j = 1;
        for (; j < rest.length; j++) {
          if (rest[j] === '(') depth++;
          else if (rest[j] === ')' && --depth === 0) break;
        }
        const r = this.script(rest.slice(2, j), this.args, this.user, this.cwd);
        out += r.out.replace(/\n+$/, '');
        i += j + 1;
      } else if ((m = /^\$\{([A-Za-z_]\w*|\d+|[?#@])(?::-([^}]*))?\}/.exec(rest))) {
        out += this.variable(m[1]!) || (m[2] ?? '');
        i += m[0].length;
      } else if ((m = /^\$([A-Za-z_]\w*|[0-9?#@*$])/.exec(rest))) {
        out += this.variable(m[1]!);
        i += m[0].length;
      } else out += s[i++];
    }
    return out;
  }
  private expandText(segs: Seg[]): string {
    return segs.map((s, i) => (s.q === "'" ? s.s : this.subst(s.q === '' && i === 0 ? this.tilde(s.s) : s.s))).join('');
  }
  private tilde(s: string): string {
    return s.replace(/^~(?=\/|$)/, this.m.users.get(this.user)?.home ?? '/').replace(/^~([a-z][\w-]*)/, (w, u: string) => this.m.users.get(u)?.home ?? w);
  }
  private expand(segs: Seg[]): string[] {
    if (segs.length === 1 && segs[0]!.q === '"' && segs[0]!.s === '$@') return this.args.slice(1);
    // Build fields; unquoted expansions are split on whitespace, quoted ones are not.
    let fields: { text: string; glob: string }[] = [];
    let open = false;
    const esc = (s: string) => s.replace(/[*?[\]]/g, '\u0000$&');
    segs.forEach((s, idx) => {
      if (s.q !== '') {
        const v = s.q === "'" ? s.s : this.subst(s.s);
        if (!open) fields.push({ text: '', glob: '' });
        const f = fields[fields.length - 1]!;
        f.text += v;
        f.glob += esc(v);
        open = true;
        return;
      }
      const src = idx === 0 ? this.tilde(s.s) : s.s;
      const v = this.subst(src);
      const parts = src.includes('$') ? v.split(/\s+/) : [v];
      parts.forEach((p, i) => {
        if (i > 0) open = false;
        if (!p && (parts.length > 1 || src.includes('$'))) return;
        if (!open) fields.push({ text: '', glob: '' });
        const f = fields[fields.length - 1]!;
        f.text += p;
        f.glob += p;
        open = true;
      });
    });
    fields = fields.flatMap((f) => {
      const brace = /^([^{}]*)\{([^{}]*,[^{}]*)\}([^{}]*)$/.exec(f.glob);
      return brace ? brace[2]!.split(',').map((x) => ({ text: brace[1] + x + brace[3], glob: brace[1] + x + brace[3] })) : [f];
    });
    return fields.flatMap((f) => {
      if (!/(^|[^\u0000])[*?]/.test(f.glob)) return [f.text];
      const hits = this.glob(f.glob.replaceAll('\u0000', ''));
      return hits.length ? hits : [f.text];
    });
  }
  private glob(pattern: string): string[] {
    const absP = pattern.startsWith('/');
    let cur: string[] = [absP ? '/' : ''];
    for (const part of pattern.split('/').filter(Boolean)) {
      const next: string[] = [];
      for (const base of cur) {
        const dir = this.m.get(this.m.abs(base || '.', this.cwd));
        if (dir?.t !== 'd' || !this.m.can(this.user, dir, 4)) continue;
        const join = (n: string) => (base === '/' ? '/' + n : base ? `${base}/${n}` : n);
        if (/[*?]/.test(part)) {
          const re = globRe(part);
          for (const n of [...dir.kids.keys()].sort()) if (re.test(n) && (part.startsWith('.') || !n.startsWith('.'))) next.push(join(n));
        } else if ((dir as DirNode).kids.has(part)) next.push(join(part));
      }
      cur = next;
    }
    return cur;
  }

  /** Tab completion for the last word of a line. */
  complete(line: string): string[] {
    const word = /(\S*)$/.exec(line)![1]!;
    const first = !line.slice(0, line.length - word.length).trim() || /(\||&&|;|sudo)\s*$/.test(line.slice(0, line.length - word.length));
    if (first && !word.includes('/')) return Object.keys(commands).filter((c) => c.startsWith(word)).sort();
    const cut = word.lastIndexOf('/') + 1;
    const dir = this.m.get(this.m.abs(this.tilde(word.slice(0, cut)) || '.', this.cwd));
    if (dir?.t !== 'd' || !this.m.can(this.user, dir, 4)) return [];
    return [...dir.kids].filter(([n]) => n.startsWith(word.slice(cut)) && (word.slice(cut).startsWith('.') || !n.startsWith('.'))).map(([n, k]) => word.slice(0, cut) + n + (k.t === 'd' ? '/' : '')).sort();
  }

  get prompt(): string {
    const home = this.m.users.get(this.user)?.home ?? '/';
    const where = this.cwd === home ? '~' : this.cwd.startsWith(home + '/') ? '~' + this.cwd.slice(home.length) : this.cwd;
    return `${this.user}@${this.m.hostname}:${where}$`;
  }
}

/** Integer arithmetic for $(( )): + - * / % and parentheses. */
function arith(src: string): number {
  const t = src.match(/\d+|[-+*/%()]/g) ?? [];
  let i = 0;
  const atom = (): number => {
    const x = t[i++];
    if (x === '-') return -atom();
    if (x === '(') {
      const v = sum();
      i++;
      return v;
    }
    return Number(x ?? 0);
  };
  const prod = (): number => {
    let v = atom();
    while (t[i] && '*/%'.includes(t[i]!)) {
      const op = t[i++];
      const r = atom();
      if (op !== '*' && r === 0) throw new SimError('division by 0');
      v = op === '*' ? v * r : op === '/' ? Math.trunc(v / r) : v % r;
    }
    return v;
  };
  const sum = (): number => {
    let v = prod();
    while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + prod() : v - prod();
    return v;
  };
  return sum();
}
