/** The state of one simulated Linux server: files, users, processes, services, network and clock. */

import type { Repo } from './git';

export type Meta = { mode: number; owner: string; group: string; mtime: number };
export type FileNode = Meta & { t: 'f'; data: string; size?: number };
export type DirNode = Meta & { t: 'd'; kids: Map<string, FsNode> };
export type LinkNode = Meta & { t: 'l'; to: string };
export type FsNode = FileNode | DirNode | LinkNode;

export type User = { name: string; uid: number; group: string; home: string; shell: string; locked: boolean };
export type Proc = { pid: number; user: string; cmd: string; started: number; open?: { path: string; node: FileNode }[]; ignoresTerm?: boolean };
export type Listener = { port: number; addr: string; pid: number; name: string; handle: (path: string) => { status: number; body: string } };
export type Journal = { at: number; unit: string; prog: string; pid: number; msg: string; err?: boolean };
export type Service = { state: 'active' | 'failed' | 'inactive'; enabled: boolean; pid: number; loaded: string; since: number; result?: string; runs: number };

/** What a program does when systemd starts it. Return `fail` to exit with an error. */
export type Program = (m: Machine, unit: Record<string, string>) => {
  fail?: string[];
  logs?: string[];
  listen?: { port: number; addr?: string; handle: Listener['handle'] };
  open?: string[];
  oneshot?: boolean;
};

export class SimError extends Error {}

export class Machine {
  root: DirNode;
  users = new Map<string, User>();
  groups = new Map<string, { gid: number; members: Set<string> }>();
  procs: Proc[] = [];
  listeners: Listener[] = [];
  journal: Journal[] = [];
  services = new Map<string, Service>();
  programs: Record<string, Program> = {};
  /** Services that can reload their settings while they run. Return an error text to refuse. */
  reloads: Record<string, (m: Machine) => string> = {};
  repos = new Map<string, Repo>();
  dns: Record<string, string> = {};
  remote: Record<string, Listener['handle']> = {};
  disk = { size: 30 * 1024 ** 3, base: 6 * 1024 ** 3 };
  now = Date.UTC(2026, 11, 16, 1, 41, 7);
  boot = Date.UTC(2026, 11, 2, 22, 10, 0);
  hostname = 'web-01';
  ip = '10.20.1.4';
  nextPid = 2100;
  nextUid = 1010;
  /** Values a mission's programs remember, such as the configuration a daemon last loaded. */
  vars: Record<string, string> = {};
  /** Runs a script file. Set by the shell that owns this machine. */
  runScript?: (text: string, args: string[], user: string) => { out: string; err: string; code: number };
  sudoers = new Set(['ops', 'root']);

  constructor() {
    this.root = { t: 'd', kids: new Map(), mode: 0o755, owner: 'root', group: 'root', mtime: this.boot };
    for (const d of ['/bin', '/etc/systemd/system', '/home', '/opt', '/root', '/srv', '/tmp', '/usr/bin', '/usr/local/bin', '/var/log', '/var/lib', '/run']) this.mkdirp(d);
    (this.get('/tmp') as DirNode).mode = 0o1777;
    (this.get('/root') as DirNode).mode = 0o700;
    this.addUser('root', 0, '/root');
    this.addUser('ops', 1000, '/home/ops');
    this.addGroup('sudo', 27).members.add('ops');
    this.addUser('www-data', 33, '/var/www', '/usr/sbin/nologin');
    this.write('/etc/hostname', 'web-01\n');
    this.write('/etc/hosts', '127.0.0.1 localhost\n127.0.1.1 web-01\n');
    this.write('/etc/resolv.conf', 'nameserver 127.0.0.53\nsearch internal.example\n');
    this.write('/etc/os-release', 'PRETTY_NAME="Practice Linux (Ubuntu-style)"\nNAME="Practice Linux"\nID=practice\nID_LIKE=debian\nVERSION_ID="1"\n');
    this.write('/home/ops/.bashrc', '# ~/.bashrc\nexport EDITOR=nano\n', { owner: 'ops', group: 'ops' });
    this.proc('root', '/sbin/init', 1);
    this.proc('root', '/usr/lib/systemd/systemd-journald', 312);
    this.proc('root', 'sshd: /usr/sbin/sshd -D [listener]', 801);
    this.listeners.push({ port: 22, addr: '0.0.0.0', pid: 801, name: 'sshd', handle: () => ({ status: 0, body: '' }) });
  }

  // ---------- users ----------
  addGroup(name: string, gid = this.nextUid++) {
    const g = { gid, members: new Set<string>() };
    this.groups.set(name, g);
    return g;
  }
  addUser(name: string, uid = this.nextUid++, home = `/home/${name}`, shell = '/bin/bash') {
    if (!this.groups.has(name)) this.addGroup(name, uid);
    const u: User = { name, uid, group: name, home, shell, locked: false };
    this.users.set(name, u);
    this.mkdirp(home, { owner: name, group: name, mode: name === 'root' ? 0o700 : 0o750 });
    return u;
  }
  groupsOf(user: string): string[] {
    const u = this.users.get(user);
    if (!u) return [];
    return [u.group, ...[...this.groups].filter(([n, g]) => n !== u.group && g.members.has(user)).map(([n]) => n)];
  }

  // ---------- files ----------
  /** Absolute, normalised path. */
  abs(path: string, cwd = '/'): string {
    const parts: string[] = [];
    for (const p of (path.startsWith('/') ? path : `${cwd}/${path}`).split('/')) {
      if (!p || p === '.') continue;
      if (p === '..') parts.pop();
      else parts.push(p);
    }
    return '/' + parts.join('/');
  }
  get(path: string, follow = true, depth = 0): FsNode | undefined {
    if (depth > 12) return undefined;
    let node: FsNode = this.root;
    const parts = this.abs(path).split('/').filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
      if (node.t !== 'd') return undefined;
      const kid: FsNode | undefined = node.kids.get(parts[i]!);
      if (!kid) return undefined;
      const last = i === parts.length - 1;
      if (kid.t === 'l' && (!last || follow)) {
        const base = '/' + parts.slice(0, i).join('/');
        return this.get([this.abs(kid.to, base), ...parts.slice(i + 1)].join('/'), follow, depth + 1);
      }
      node = kid;
    }
    return node;
  }
  read(path: string): string {
    const n = this.get(path);
    return n?.t === 'f' ? n.data : '';
  }
  parent(path: string): [DirNode | undefined, string] {
    const a = this.abs(path);
    const i = a.lastIndexOf('/');
    const p = this.get(a.slice(0, i) || '/');
    return [p?.t === 'd' ? p : undefined, a.slice(i + 1)];
  }
  mkdirp(path: string, meta: Partial<Meta> = {}): DirNode {
    let node = this.root;
    for (const part of this.abs(path).split('/').filter(Boolean)) {
      let kid = node.kids.get(part);
      if (!kid) {
        kid = { t: 'd', kids: new Map(), mode: 0o755, owner: 'root', group: 'root', mtime: this.now, ...meta };
        node.kids.set(part, kid);
      }
      if (kid.t !== 'd') throw new SimError(`${path}: Not a directory`);
      node = kid;
    }
    return Object.assign(node, meta);
  }
  write(path: string, data: string, meta: Partial<Meta & { size: number }> = {}): FileNode {
    const [dir, name] = this.parent(path);
    const d = dir ?? this.mkdirp(this.abs(path).replace(/\/[^/]*$/, '') || '/');
    const old = this.get(path);
    if (old?.t === 'f') {
      old.data = data;
      old.mtime = this.now;
      delete old.size;
      return Object.assign(old, meta);
    }
    const node: FileNode = { t: 'f', data, mode: 0o644, owner: 'root', group: 'root', mtime: this.now, ...meta };
    d.kids.set(name, node);
    return node;
  }
  can(user: string, node: Meta, bit: 4 | 2 | 1): boolean {
    if (user === 'root') return bit !== 1 || (node as FsNode).t === 'd' || (node.mode & 0o111) > 0;
    const shift = node.owner === user ? 6 : this.groupsOf(user).includes(node.group) ? 3 : 0;
    return ((node.mode >> shift) & bit) === bit;
  }
  /** True when the user may walk every parent directory of the path. */
  reach(user: string, path: string): boolean {
    const parts = this.abs(path).split('/').filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
      const d = this.get('/' + parts.slice(0, i).join('/'));
      if (d && !this.can(user, d, 1)) return false;
    }
    return true;
  }
  canRead(user: string, path: string): boolean {
    const n = this.get(path);
    return !!n && this.reach(user, path) && this.can(user, n, 4);
  }
  size(n: FsNode): number {
    if (n.t === 'f') return n.size ?? new TextEncoder().encode(n.data).length;
    if (n.t === 'l') return n.to.length;
    let s = 4096;
    for (const k of n.kids.values()) s += this.size(k);
    return s;
  }
  contains(target: FsNode, node: FsNode = this.root): boolean {
    if (node === target) return true;
    return node.t === 'd' && [...node.kids.values()].some((k) => this.contains(target, k));
  }
  /** Files that were deleted while a process still holds them open. They still use disk space. */
  ghosts(): { proc: Proc; path: string; node: FileNode }[] {
    return this.procs.flatMap((p) => (p.open ?? []).filter((o) => !this.contains(o.node)).map((o) => ({ proc: p, ...o })));
  }
  used(): number {
    return Math.min(this.disk.size, this.disk.base + this.size(this.root) + this.ghosts().reduce((s, g) => s + this.size(g.node), 0));
  }
  full(): boolean {
    return this.used() >= this.disk.size * 0.995;
  }

  // ---------- processes ----------
  proc(user: string, cmd: string, pid = this.nextPid++): Proc {
    const p: Proc = { pid, user, cmd, started: this.now };
    this.procs.push(p);
    return p;
  }
  kill(pid: number, force = false): boolean {
    const p = this.procs.find((x) => x.pid === pid);
    if (!p) return false;
    if (p.ignoresTerm && !force) return true;
    this.procs = this.procs.filter((x) => x !== p);
    this.listeners = this.listeners.filter((l) => l.pid !== pid);
    for (const [name, s] of this.services) {
      if (s.pid === pid && s.state === 'active') {
        s.state = force ? 'failed' : 'inactive';
        s.result = force ? 'signal' : undefined;
        s.pid = 0;
        this.log(name, 'systemd', 1, `${name}.service: ${force ? "Main process exited, code=killed, status=9/KILL" : 'Deactivated successfully.'}`);
      }
    }
    return true;
  }
  log(unit: string, prog: string, pid: number, msg: string, err = false) {
    this.journal.push({ at: this.now, unit, prog, pid, msg, err });
  }

  // ---------- systemd ----------
  unitPath(name: string): string {
    const [n, ext] = /\.(service|timer)$/.test(name) ? [name, ''] : [name, '.service'];
    return `/etc/systemd/system/${n}${ext}`;
  }
  static parseUnit(text: string): Record<string, string> {
    const out: Record<string, string> = {};
    let section = '';
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#') || line.startsWith(';')) continue;
      const h = /^\[(\w+)\]$/.exec(line);
      if (h) section = h[1]!;
      else {
        const i = line.indexOf('=');
        if (i > 0) out[`${section}.${line.slice(0, i).trim()}`] = line.slice(i + 1).trim();
      }
    }
    return out;
  }
  /** Read unit files from disk, as `systemctl daemon-reload` does. */
  daemonReload() {
    const dir = this.get('/etc/systemd/system') as DirNode;
    for (const [file, node] of dir.kids) {
      if (node.t !== 'f') continue;
      const key = file.replace(/\.service$/, '');
      const s = this.services.get(key);
      if (s) s.loaded = node.data;
      else if (/\.(service|timer)$/.test(file)) this.services.set(key, { state: 'inactive', enabled: false, pid: 0, loaded: node.data, since: this.now, runs: 0 });
    }
  }
  start(name: string): boolean {
    const key = name.replace(/\.service$/, '');
    const s = this.services.get(key);
    if (!s) return false;
    if (s.state === 'active') return true;
    const unit = Machine.parseUnit(s.loaded);
    const desc = unit['Unit.Description'] ?? key;
    s.since = this.now;
    if (key.endsWith('.timer')) {
      const target = unit['Timer.Unit']?.replace(/\.service$/, '') ?? key.replace(/\.timer$/, '');
      if (!unit['Timer.OnCalendar'] && !unit['Timer.OnBootSec'] && !unit['Timer.OnUnitActiveSec']) return this.failUnit(key, s, desc, 'Timer unit lacks value setting. Refusing.', 'resources');
      if (!this.services.has(target)) return this.failUnit(key, s, desc, `Refusing to start, unit ${target}.service to trigger not loaded.`, 'resources');
      s.state = 'active';
      this.log(key, 'systemd', 1, `Started ${key} - ${desc}.`);
      return true;
    }
    const exec = unit['Service.ExecStart'];
    this.log(key, 'systemd', 1, `Starting ${key}.service - ${desc}...`);
    if (!exec) return this.failUnit(key, s, desc, `${key}.service: Service has no ExecStart= setting. Refusing.`, 'bad-setting');
    const bin = exec.replace(/^[-@+!]+/, '').split(/\s+/)[0]!;
    const user = unit['Service.User'] ?? 'root';
    if (!this.users.has(user)) return this.failUnit(key, s, desc, `${key}.service: Failed to determine user credentials: No such process`, 'exit-code', '217/USER');
    const node = this.get(bin);
    if (!node || node.t !== 'f' || !this.can(user, node, 1) || !this.reach(user, bin)) {
      return this.failUnit(key, s, desc, `${key}.service: Unable to locate executable '${bin}': ${node ? 'Permission denied' : 'No such file or directory'}`, 'exit-code', '203/EXEC');
    }
    const prog = this.programs[bin];
    const run: ReturnType<Program> = prog ? prog(this, { ...unit, 'Service.User': user }) : { oneshot: true };
    if (!prog && node.data.startsWith('#!') && this.runScript) {
      const r = this.runScript(node.data, [bin], user);
      run.logs = r.out.split('\n').filter(Boolean);
      if (r.code) run.fail = r.err.split('\n').filter(Boolean);
    }
    const name0 = bin.split('/').pop()!;
    const p = this.proc(user, exec);
    for (const l of run.logs ?? []) this.log(key, name0, p.pid, l);
    s.runs++;
    if (run.fail) {
      for (const l of run.fail) this.log(key, name0, p.pid, l, true);
      this.procs = this.procs.filter((x) => x !== p);
      return this.failUnit(key, s, desc, `${key}.service: Main process exited, code=exited, status=1/FAILURE`, 'exit-code', '1/FAILURE');
    }
    if (run.oneshot || unit['Service.Type'] === 'oneshot') {
      this.procs = this.procs.filter((x) => x !== p);
      s.state = 'inactive';
      s.result = undefined;
      this.log(key, 'systemd', 1, `${key}.service: Deactivated successfully.`);
      this.log(key, 'systemd', 1, `Finished ${key}.service - ${desc}.`);
      return true;
    }
    if (run.listen) this.listeners.push({ port: run.listen.port, addr: run.listen.addr ?? '0.0.0.0', pid: p.pid, name: name0, handle: run.listen.handle });
    p.open = (run.open ?? []).flatMap((path) => {
      const f = this.get(path);
      return f?.t === 'f' ? [{ path, node: f }] : [];
    });
    s.state = 'active';
    s.pid = p.pid;
    s.result = undefined;
    this.log(key, 'systemd', 1, `Started ${key}.service - ${desc}.`);
    return true;
  }
  private failUnit(key: string, s: Service, desc: string, msg: string, result: string, status?: string): false {
    s.state = 'failed';
    s.result = status ? `${result}|${status}` : result;
    s.pid = 0;
    this.log(key, 'systemd', 1, msg, true);
    this.log(key, 'systemd', 1, `${key}${key.endsWith('.timer') ? '' : '.service'}: Failed with result '${result}'.`, true);
    this.log(key, 'systemd', 1, `Failed to start ${key}${key.endsWith('.timer') ? '' : '.service'} - ${desc}.`, true);
    return false;
  }
  stop(name: string): boolean {
    const key = name.replace(/\.service$/, '');
    const s = this.services.get(key);
    if (!s) return false;
    if (s.state === 'active' && s.pid) {
      const pid = s.pid;
      this.procs = this.procs.filter((p) => p.pid !== pid);
      this.listeners = this.listeners.filter((l) => l.pid !== pid);
      this.log(key, 'systemd', 1, `Stopped ${key}.service.`);
    }
    s.state = 'inactive';
    s.pid = 0;
    s.result = undefined;
    s.since = this.now;
    return true;
  }
  /** Install a unit file, load it, and optionally start it. Used by mission setup. */
  install(name: string, unit: string, opts: { start?: boolean; enabled?: boolean } = {}) {
    this.write(this.unitPath(name), unit);
    this.daemonReload();
    const s = this.services.get(name)!;
    s.enabled = opts.enabled ?? true;
    if (opts.start) this.start(name);
  }

  // ---------- network ----------
  hostsEntry(host: string): string | undefined {
    for (const line of this.read('/etc/hosts').split('\n')) {
      const [ip, ...names] = line.replace(/#.*/, '').trim().split(/\s+/);
      if (ip && names.includes(host)) return ip;
    }
    return undefined;
  }
  resolve(host: string): string | undefined {
    if (/^\d+(\.\d+){3}$/.test(host)) return host;
    return this.hostsEntry(host) ?? this.dns[host];
  }
  http(host: string, port: number, path: string): { status: number; body: string } | 'dns' | 'refused' | 'timeout' {
    const ip = this.resolve(host);
    if (!ip) return 'dns';
    if (ip.startsWith('127.') || ip === this.ip) {
      const l = this.listeners.find((x) => x.port === port && (x.addr === '0.0.0.0' || x.addr === ip || (x.addr === '127.0.0.1' && ip.startsWith('127.'))));
      return l ? l.handle(path) : 'refused';
    }
    const r = this.remote[`${ip}:${port}`];
    return r ? r(path) : 'timeout';
  }
}
