/** Checksums, secrets and the web proxy for the practice machine. */
import type { Machine } from './machine';
import { bad, ok, type Command } from './shell';

const K: number[] = [];
const H0: number[] = [];
for (let n = 2; K.length < 64; n++) {
  if ([...Array(Math.floor(Math.sqrt(n)) - 1).keys()].some((i) => n % (i + 2) === 0)) continue;
  const part = (x: number) => ((x - Math.floor(x)) * 2 ** 32) | 0;
  if (H0.length < 8) H0.push(part(Math.sqrt(n)));
  K.push(part(Math.cbrt(n)));
}
/** The real SHA-256, so a sum made here matches one made on any other machine. */
export function sha256(text: string): string {
  const data = [...new TextEncoder().encode(text)];
  const bits = data.length * 8;
  data.push(0x80);
  while (data.length % 64 !== 56) data.push(0);
  for (let i = 7; i >= 0; i--) data.push(Math.floor(bits / 2 ** (8 * i)) & 255);
  const h = [...H0];
  const rot = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < data.length; o += 64) {
    const w = Array.from({ length: 16 }, (_, i) => (data[o + i * 4]! << 24) | (data[o + i * 4 + 1]! << 16) | (data[o + i * 4 + 2]! << 8) | data[o + i * 4 + 3]!);
    for (let i = 16; i < 64; i++) {
      const [a, b] = [w[i - 15]!, w[i - 2]!];
      w.push((w[i - 16]! + (rot(a, 7) ^ rot(a, 18) ^ (a >>> 3)) + w[i - 7]! + (rot(b, 17) ^ rot(b, 19) ^ (b >>> 10))) | 0);
    }
    let [a, b, c, d, e, f, g, z] = h as [number, number, number, number, number, number, number, number];
    for (let i = 0; i < 64; i++) {
      const t1 = (z + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) | 0;
      const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [z, g, f, e, d, c, b, a] = [g, f, e, (d + t1) | 0, c, b, a, (t1 + t2) | 0];
    }
    [a, b, c, d, e, f, g, z].forEach((x, i) => (h[i] = (h[i]! + x) | 0));
  }
  return h.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

const SITE = '/etc/nginx/conf.d/shop.conf';
/** Read the proxy file. Only the parts that a small reverse proxy needs. */
export function nginxConfig(m: Machine): { error: string; routes: { path: string; port: number }[] } {
  const routes: { path: string; port: number }[] = [];
  const open: string[] = [];
  let path = '';
  let error = '';
  m.read(SITE).split('\n').forEach((raw, i) => {
    const l = raw.replace(/#.*/, '').trim();
    const at = `in ${SITE}:${i + 1}`;
    if (!l || error) return;
    if (l.endsWith('{')) {
      const g = /^(server|location)\s*(\S*)\s*\{$/.exec(l);
      if (!g) return void (error = `unknown directive "${l.split(/[\s{]/)[0]}" ${at}`);
      open.push(g[1]!);
      if (g[1] === 'location') path = g[2]!;
    } else if (l === '}') {
      if (!open.pop()) error = `unexpected "}" ${at}`;
    } else if (!l.endsWith(';')) error = `directive "${l.split(/\s/)[0]}" is not terminated by ";" ${at}`;
    else {
      const [k, v] = l.slice(0, -1).split(/\s+/) as [string, string | undefined];
      if (!['listen', 'server_name', 'proxy_pass', 'proxy_set_header', 'access_log', 'error_log', 'root'].includes(k)) error = `unknown directive "${k}" ${at}`;
      else if (k === 'proxy_pass') {
        const g = /^http:\/\/(?:127\.0\.0\.1|localhost):(\d+)\/?$/.exec(v ?? '');
        if (g) routes.push({ path, port: Number(g[1]) });
        else error = `invalid URL prefix ${at}`;
      }
    }
  });
  if (!error && open.length) error = `unexpected end of file, expecting "}" in ${SITE}`;
  return { error, routes };
}

export const extra: Record<string, Command> = {
  sha256sum(args, c) {
    const files = args.filter((x) => !x.startsWith('-'));
    if (!args.includes('-c') && !args.includes('--check')) return ok(files.map((f) => `${sha256(c.sh.readFor(f, c.user))}  ${f}\n`).join(''));
    let out = '';
    let wrong = 0;
    for (const l of c.sh.readFor(files[0] ?? '', c.user).split('\n').filter(Boolean)) {
      const [sum, name] = l.split(/\s+\*?/) as [string, string];
      const good = !!c.m.get(c.m.abs(name, c.cwd)) && sha256(c.sh.readFor(name, c.user)) === sum;
      if (!good) wrong++;
      out += `${name}: ${good ? 'OK' : 'FAILED'}\n`;
    }
    return { out, err: wrong ? `sha256sum: WARNING: ${wrong} computed checksum${wrong > 1 ? 's' : ''} did NOT match\n` : '', code: wrong ? 1 : 0 };
  },
  openssl(args, c) {
    const n = Number(args[args.length - 1]);
    if (args[0] !== 'rand' || !args.includes('-hex') || !(n > 0 && n <= 64)) return bad('The practice terminal supports one form only: openssl rand -hex 24');
    c.m.vars['rand'] = String(Number(c.m.vars['rand'] ?? 0) + 1);
    return ok((sha256(`${c.m.now}${c.m.vars['rand']}`) + sha256(`${c.m.vars['rand']}x`)).slice(0, n * 2) + '\n');
  },
  nginx(args, c) {
    if (!args.includes('-t')) return bad('Use systemctl to start, stop or reload nginx. nginx -t checks the configuration.');
    if (c.user !== 'root') return bad('nginx: [emerg] open() "/run/nginx.pid" failed (13: Permission denied)');
    const { error } = nginxConfig(c.m);
    if (error) return bad(`nginx: [emerg] ${error}\nnginx: configuration file /etc/nginx/nginx.conf test failed`);
    return { out: '', err: 'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful\n', code: 0 };
  },
  readlink(args, c) {
    const f = args.filter((x) => !x.startsWith('-'))[0] ?? '';
    const n = c.m.get(c.m.abs(f, c.cwd), false);
    return n?.t === 'l' ? ok(n.to + '\n') : { out: '', err: '', code: 1 };
  },
};
