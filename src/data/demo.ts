import { app, health, unit } from '../sim/core-missions';
import { nginxConfig, sha256 } from '../sim/extra';
import { seedRepo } from '../sim/git';
import { Machine } from '../sim/machine';
import { Shell } from '../sim/shell';
import type { Entry } from './guide';

/** A small shop server, different from every mission, so a replay never gives an answer away. */
export function demoServer(): Machine {
  const m = new Machine();
  const own = { owner: 'ops', group: 'ops' };
  app(m, 'shop', 984, '/opt/shop/shop-api');
  m.addUser('mia', 1001);
  m.groups.get('sudo')!.members.add('mia');
  m.addGroup('platform', 1100);
  m.write('/etc/shop/shop.conf', 'port=8080\nlog_level=info\n');
  m.write('/etc/shop/secret.key', 'example only\n', { mode: 0o640 });
  m.write('/srv/staging/shop.conf', 'port=8080\nlog_level=debug\n');
  m.write('/var/log/shop/access.log', ['10.0.0.9 GET /home 200', '10.0.0.7 GET /cart 200', '10.0.0.9 POST /pay 500', '10.0.0.9 GET /home 200', '10.0.0.4 POST /pay 200', '10.0.0.9 POST /pay 500'].join('\n') + '\n');
  m.write('/var/log/shop/trace.log', 'TRACE\n', { owner: 'shop', group: 'shop', size: 14 * 1024 ** 3 });
  for (const f of ['reports/november.csv', 'reports/december.csv', 'reports/.draft', 'old/upload.tmp', 'old/october.csv']) m.write('/srv/' + f, 'total,1200\n', own);
  m.mkdirp('/srv/reports', own);
  m.mkdirp('/srv/old', own);
  for (const v of ['v1', 'v2']) m.write(`/srv/app/${v}/VERSION`, v + '\n');
  (m.get('/srv/app') as import('../sim/machine').DirNode).kids.set('current', { t: 'l', to: '/srv/app/v1', mode: 0o777, owner: 'root', group: 'root', mtime: m.now });
  m.write('/home/ops/hosts.txt', 'app-1\napp-2\napp-3\n', own);
  m.write('/srv/backup/monday.db', 'rows=100\nEND\n');
  m.write('/srv/backup/tuesday.db', 'rows=1');
  m.write('/srv/backup/SHA256SUMS', `${sha256('rows=100\nEND\n')}  monday.db\n${sha256('rows=120\nEND\n')}  tuesday.db\n`);
  m.dns['db.internal.example'] = '10.20.2.5';
  m.write('/etc/ssh/sshd_config', 'Port 22\nPermitRootLogin no\nPasswordAuthentication yes\n');
  m.write('/usr/sbin/nginx', '(program)\n', { mode: 0o755 });
  m.write('/etc/nginx/conf.d/shop.conf', 'server {\n    listen 80;\n    location / {\n        proxy_pass http://127.0.0.1:8080;\n    }\n}\n');
  m.programs['/opt/shop/shop-api'] = (x) => ({
    logs: [`settings loaded, log_level=${/log_level=(\w+)/.exec(x.read('/etc/shop/shop.conf'))?.[1]}`, 'listening on :8080'],
    listen: { port: 8080, handle: health },
    open: ['/var/log/shop/trace.log'],
  });
  m.programs['/usr/sbin/nginx'] = () => ({ listen: { port: 80, handle: (p) => { const r = m.http('127.0.0.1', 8080, p); return typeof r === 'string' ? { status: 502, body: '502\n' } : r; } } });
  m.reloads['nginx'] = (x) => nginxConfig(x).error;
  m.write('/usr/local/bin/nightly.sh', '#!/bin/bash\necho saved\n', { mode: 0o755 });
  m.install('shop-api', unit('Shop API', '/opt/shop/shop-api', 'shop'), { start: true });
  m.install('nginx', unit('nginx web server', '/usr/sbin/nginx', 'root'), { start: true });
  m.install('nightly', '[Unit]\nDescription=Nightly backup\n\n[Service]\nType=oneshot\nExecStart=/usr/local/bin/nightly.sh\n');
  m.install('nightly.timer', '[Unit]\nDescription=Nightly backup timer\n\n[Timer]\nOnCalendar=*-*-* 02:00:00\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n', { start: true });
  m.programs['/usr/local/bin/mail-agent'] = () => ({ fail: ['cannot reach smtp.internal.example: connection timed out'] });
  m.write('/usr/local/bin/mail-agent', '(program)\n', { mode: 0o755 });
  m.install('mail-agent', unit('Mail agent', '/usr/local/bin/mail-agent', 'root'), { start: true });
  m.proc('mia', 'python3 -m http.server 8000');
  seedRepo(m, '/home/ops/site', 'ops', [
    { msg: 'Add the site', author: 'Mara Cruz <mara@company.example>', daysAgo: 9, files: { 'hours.txt': 'Open Monday\n', 'contact.txt': 'Room 2\n' } },
    { msg: 'Move the contact page', author: 'Jon Bell <jon@company.example>', daysAgo: 1, files: { 'contact.txt': 'Room 9\n' } },
  ]);
  return m;
}

export type Step = { prompt: string; line: string; out: string; err: string; failed: boolean; caption: string };
export function play(entry: Entry): Step[] {
  const m = demoServer();
  const sh = new Shell(m);
  return entry.demo.map(([line, caption]) => {
    const prompt = sh.prompt;
    const r = sh.run(line);
    m.now += 4000;
    return { prompt, line, out: r.out.trimEnd(), err: r.err.trimEnd(), failed: r.code !== 0 && !!r.err, caption };
  });
}
