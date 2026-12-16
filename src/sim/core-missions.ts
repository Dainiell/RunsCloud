import { sshConfig } from './commands';
import { Machine, type Listener } from './machine';
import type { Mission } from './mission';
import { Shell } from './shell';

export const man = (name: string, section: number) => ({ title: `${name}(${section}) manual`, url: `https://man7.org/linux/man-pages/man${section}/${name}.${section}.html` });
const GB = 1024 ** 3;
export const health: Listener['handle'] = (p) => (p === '/health' ? { status: 200, body: '{"status":"ok"}\n' } : p === '/' ? { status: 200, body: '{"service":"up"}\n' } : { status: 404, body: '{"error":"not found"}\n' });
export const unit = (desc: string, exec: string, user: string, extra = '') => `[Unit]\nDescription=${desc}\nAfter=network.target\n\n[Service]\nExecStart=${exec}\nUser=${user}\n${extra}\n[Install]\nWantedBy=multi-user.target\n`;
const binary = (m: Machine, path: string) => m.write(path, '(program)\n', { mode: 0o755 });
/** Create a service account whose program folder other accounts may enter. */
export const app = (m: Machine, user: string, uid: number, program?: string) => {
  m.addUser(user, uid, `/opt/${user}`, '/usr/sbin/nologin');
  m.get(`/opt/${user}`)!.mode = 0o755;
  if (program) binary(m, program);
};
export const active = (m: Machine, name: string) => m.services.get(name)?.state === 'active';
const env = (text: string) => Object.fromEntries(text.split('\n').filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
export const get = (m: Machine, port: number, path = '/health') => {
  const r = m.http('localhost', port, path);
  return typeof r === 'string' ? 0 : r.status;
};
const loaded = (m: Machine, name: string) => Machine.parseUnit(m.services.get(name)?.loaded ?? '');

export const coreMissions: Mission[] = [
  {
    id: 'first-login',
    title: 'Work out what an unknown server does',
    tier: 'beginner',
    minutes: 20,
    skills: ['linux', 'shell'],
    ticket: {
      from: 'Platform lead',
      ask: 'Nobody documented this server. Tell me its hostname, which account runs the billing program, and which port billing is set to use. Put all three in /home/ops/report.txt. Also keep a copy of the billing configuration in /home/ops/backup.',
      why: 'We migrate this server next week and cannot move what we do not understand.',
    },
    learn: [
      ['pwd', 'shows the folder you are in'],
      ['ls -la', 'lists everything here, including hidden files that start with a dot'],
      ['cat FILE', 'prints a file'],
      ['ps aux', 'lists every running program and who runs it'],
      ['find / -name "billing*"', 'searches the whole machine by name'],
      ['echo text >> FILE', 'adds a line to a file. One > replaces the file.'],
    ],
    setup(m) {
      app(m, 'svc-billing', 996);
      binary(m, '/opt/billing/billing');
      m.write('/etc/billing/billing.conf', '# Managed by hand. Sorry.\nlisten_port = 7443\ncurrency = PHP\nlog_dir = /var/log/billing\n');
      m.write('/var/log/billing/billing.log', '2026-12-14 09:30:12 INFO started on port 7443\n');
      m.write('/home/ops/.notes', 'billing config lives somewhere under /etc\n', { owner: 'ops', group: 'ops' });
      m.proc('svc-billing', '/opt/billing/billing --config /etc/billing/billing.conf');
      m.proc('www-data', '/usr/sbin/nginx');
    },
    checks: [
      { text: 'report.txt has the hostname', test: (m) => /\bweb-01\b/.test(m.read('/home/ops/report.txt')) },
      { text: 'report.txt names the account that runs billing', test: (m) => /\bsvc-billing\b/.test(m.read('/home/ops/report.txt')) },
      { text: 'report.txt has the billing port', test: (m) => /\b7443\b/.test(m.read('/home/ops/report.txt')) },
      { text: 'The billing configuration is copied into the backup folder', test: (m) => m.read('/home/ops/backup/billing.conf').includes('listen_port = 7443') },
    ],
    hints: [
      'Start with hostname, then ps aux. The first column of ps aux is the account that runs each program.',
      'The billing line in ps aux also shows the path of its configuration file.',
      'Send output straight into the report: hostname > report.txt, then add more lines with >>.',
    ],
    solution: [
      'hostname > ~/report.txt',
      'ps aux | grep billing',
      'echo "billing runs as svc-billing" >> ~/report.txt',
      'grep listen_port /etc/billing/billing.conf >> ~/report.txt',
      'mkdir -p ~/backup',
      'cp /etc/billing/billing.conf ~/backup/',
      'cat ~/report.txt',
    ],
    lesson: 'Running programs tell you more than documents do. ps shows what is running, who runs it and often where its configuration lives.',
    real: 'On a real server, also run systemctl list-units --type=service and ss -tlnp. Record what you find before you change anything.',
    interview: [
      { q: 'You get access to a server nobody documented. What do you check first?', a: 'Operating system and hostname, running services, listening ports, disk and memory use, scheduled jobs, and recent logs. All of it read-only.' },
      { q: 'What is the difference between > and >>?', a: '> replaces the file. >> adds to the end. Mixing them up is a common way to lose a configuration file.' },
      { q: 'Where do services normally keep configuration and logs?', a: 'Configuration is usually under /etc and logs under /var/log or in the systemd journal.' },
    ],
    sources: [man('ps', 1), man('find', 1), man('file-hierarchy', 7)],
  },
  {
    id: 'read-logs',
    title: 'Find the endpoint that is failing',
    tier: 'beginner',
    minutes: 25,
    skills: ['linux', 'shell', 'observability'],
    ticket: {
      from: 'Support desk',
      ask: 'Customers report errors. Read /var/log/nginx/access.log. Write the path that returns the most 5xx errors to /home/ops/worst-path.txt, and the client address with the most requests to /home/ops/top-client.txt.',
      why: 'Engineering needs one endpoint to look at, not a 400-line log.',
    },
    learn: [
      ['head -3 FILE', 'shows the first three lines, so you learn the format'],
      ["awk '{print $1}' FILE", 'prints the first column of every line'],
      ["awk '$9 >= 500' FILE", 'keeps lines whose ninth column is 500 or more'],
      ['sort | uniq -c', 'groups equal lines and counts them'],
      ['sort -rn | head -1', 'puts the largest number first and keeps one line'],
    ],
    setup(m) {
      const paths = ['/', '/products', '/cart', '/api/orders', '/api/quotes', '/login', '/images/logo.svg'];
      const out: string[] = [];
      let seed = 7;
      const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
      for (let i = 0; i < 400; i++) {
        const p = paths[rnd(paths.length)]!;
        const ip = i % 5 === 0 ? '203.0.113.44' : `198.51.100.${10 + rnd(60)}`;
        const r = rnd(100);
        const code = p === '/api/quotes' ? (r < 70 ? 502 : 200) : p === '/api/orders' ? (r < 12 ? 500 : 201) : p === '/login' && r < 60 ? 401 : r < 3 ? 404 : 200;
        const s = i * 7;
        out.push(`${ip} - - [16/Dec/2026:08:${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')} +0800] "GET ${p} HTTP/1.1" ${code} ${200 + rnd(4000)}`);
      }
      m.write('/var/log/nginx/access.log', out.join('\n') + '\n');
    },
    checks: [
      { text: 'worst-path.txt names the path with the most 5xx responses', test: (m) => /^\s*(\d+\s+)?\/api\/quotes\s*$/.test(m.read('/home/ops/worst-path.txt')) },
      { text: 'top-client.txt names the busiest client address', test: (m) => /^\s*(\d+\s+)?203\.0\.113\.44\s*$/.test(m.read('/home/ops/top-client.txt')) },
    ],
    hints: [
      'Print one line with head -1. Count the columns separated by spaces: the address is 1, the path is 7 and the status is 9.',
      'Filter first, then count. awk can do both steps of the filter: a condition, then which column to print.',
      "Chain it: awk '$9 >= 500 {print $7}' FILE | sort | uniq -c | sort -rn | head -1",
    ],
    solution: [
      'head -2 /var/log/nginx/access.log',
      "awk '$9 >= 500 {print $7}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -1 > ~/worst-path.txt",
      "awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -1 > ~/top-client.txt",
      'cat ~/worst-path.txt ~/top-client.txt',
    ],
    lesson: 'Filter, pick a column, sort, count, sort again. This chain answers most "which one is worst" questions on any server.',
    real: 'In the cloud you often ask the same question in a log query language. The thinking is the same: filter, group, count, order.',
    interview: [
      { q: 'How do you find the most frequent error in a large log file?', a: 'Filter to errors, extract the field that matters, then sort, uniq -c and sort -rn. Check the format with head first.' },
      { q: 'Why must you sort before uniq -c?', a: 'uniq only merges lines that are next to each other.' },
      { q: 'What does a 502 tell you that a 500 does not?', a: 'A 502 means a proxy got a bad response from the service behind it, so look at that service. A 500 means the server itself hit an unexpected error.' },
    ],
    sources: [man('sort', 1), man('uniq', 1), man('grep', 1)],
  },
  {
    id: 'permissions',
    title: 'Fix access to a secret without exposing it',
    tier: 'beginner',
    minutes: 25,
    skills: ['linux', 'identity', 'secrets'],
    ticket: {
      from: 'Payments team',
      ask: 'The payments service will not start after last night’s password change. It needs to read /etc/payments/db.conf. Get it running, and make sure other accounts on this server still cannot read that file.',
      why: 'The file holds a database password. An auditor will check its permissions.',
    },
    learn: [
      ['ls -l FILE', 'shows permissions, owner and group'],
      ['chown root:payments FILE', 'sets the owner to root and the group to payments'],
      ['chmod 640 FILE', 'owner reads and writes, group reads, everyone else gets nothing'],
      ['sudo -u payments cat FILE', 'tests access as that account'],
      ['systemctl status NAME', 'shows whether a service runs and its last log lines'],
    ],
    setup(m) {
      app(m, 'payments', 995, '/opt/payments/payments');
      m.addUser('intern', 1002);
      m.write('/etc/payments/db.conf', 'host=db.internal.example\nuser=payments\npassword=example-only-not-real\n', { mode: 0o600 });
      m.programs['/opt/payments/payments'] = (x, u) => (x.canRead(u['Service.User']!, '/etc/payments/db.conf') ? { logs: ['listening on :8080'], listen: { port: 8080, handle: health } } : { fail: ["cannot open '/etc/payments/db.conf': Permission denied"] });
      m.install('payments', unit('Payments API', '/opt/payments/payments', 'payments'), { start: true });
    },
    checks: [
      { text: 'The payments service is running', test: (m) => active(m, 'payments') },
      { text: 'The payments account can read db.conf', test: (m) => m.canRead('payments', '/etc/payments/db.conf') },
      { text: 'Other accounts cannot read db.conf', test: (m) => !!m.get('/etc/payments/db.conf') && !m.canRead('intern', '/etc/payments/db.conf') },
      { text: 'The payments account cannot change db.conf', test: (m) => !!m.get('/etc/payments/db.conf') && !m.can('payments', m.get('/etc/payments/db.conf')!, 2) },
      { text: 'The service still runs as payments, not root', test: (m) => loaded(m, 'payments')['Service.User'] === 'payments' },
    ],
    hints: [
      'Read the error with systemctl status payments, then look at the file with ls -l /etc/payments/db.conf.',
      'Making the file readable by everyone would start the service and fail the audit. Give access to one group instead.',
      'Set the group to payments with chown, give the group read access with chmod 640, then restart the service.',
    ],
    solution: ['systemctl status payments', 'ls -l /etc/payments/db.conf', 'sudo chown root:payments /etc/payments/db.conf', 'sudo chmod 640 /etc/payments/db.conf', 'sudo systemctl restart payments', 'systemctl is-active payments'],
    lesson: 'Give the smallest access that works. chmod 777 makes the error go away and hands the password to every account on the server.',
    real: 'In the cloud, prefer no password file at all. A managed identity lets a service sign in without a stored secret.',
    interview: [
      { q: 'What does mode 640 mean?', a: 'The owner can read and write, the group can read, and everyone else has no access.' },
      { q: 'Why is chmod 777 a bad fix?', a: 'Any account, including a compromised one, can then read and change the file. It also hides the real cause.' },
      { q: 'A service cannot read a file that looks readable. What else could block it?', a: 'A parent folder without execute permission, a different service account than you expected, or a security module such as AppArmor or SELinux.' },
    ],
    sources: [man('chmod', 1), man('chown', 1)],
  },
  {
    id: 'broken-service',
    title: 'Bring a failed service back',
    tier: 'beginner',
    minutes: 25,
    skills: ['linux', 'observability', 'incident'],
    ticket: {
      from: 'On-call alert',
      ask: 'checkout-api on web-01 has been down since this morning’s release. Restore it, confirm http://localhost:8080/health answers, and make sure it also starts after a reboot.',
      why: 'Customers cannot pay while this service is down.',
    },
    learn: [
      ['systemctl status checkout-api', 'shows the state and the last log lines'],
      ['journalctl -u checkout-api', 'shows the full log of one service'],
      ["sed -i 's/OLD/NEW/' FILE", 'replaces text inside a file'],
      ['sudo systemctl restart NAME', 'starts the service again with the new configuration'],
      ['systemctl is-enabled NAME', 'tells you whether it starts at boot'],
      ['curl -i URL', 'requests a page and shows the status code'],
    ],
    setup(m) {
      app(m, 'checkout', 994, '/opt/checkout/checkout-api');
      m.write('/etc/checkout/checkout.env', '# checkout-api settings\nPORT=8080\nDB_URL=postgres://db.internal.example/checkout\nLOG_LEVEL=info\n');
      m.write('/opt/checkout/CHANGELOG', '2.8.0  DB_URL is now called DATABASE_URL\n2.7.3  Faster totals\n');
      m.programs['/opt/checkout/checkout-api'] = (x) => {
        const e = env(x.read('/etc/checkout/checkout.env'));
        if (!e['DATABASE_URL']) return { logs: ['checkout-api 2.8.0 starting'], fail: ['fatal: required setting DATABASE_URL is missing in /etc/checkout/checkout.env'] };
        if (!/^\d+$/.test(e['PORT'] ?? '')) return { fail: [`fatal: PORT is not a number: ${e['PORT'] ?? '(empty)'}`] };
        return { logs: ['checkout-api 2.8.0 starting', `listening on :${e['PORT']}`], listen: { port: Number(e['PORT']), handle: health } };
      };
      m.install('checkout-api', unit('Checkout API', '/opt/checkout/checkout-api', 'checkout', 'EnvironmentFile=/etc/checkout/checkout.env\nRestart=on-failure\n'), { start: true, enabled: false });
    },
    checks: [
      { text: 'checkout-api is running', test: (m) => active(m, 'checkout-api') },
      { text: 'The health check on port 8080 answers', test: (m) => get(m, 8080) === 200 },
      { text: 'checkout-api starts after a reboot', test: (m) => !!m.services.get('checkout-api')?.enabled },
    ],
    hints: [
      'Let the service tell you what is wrong: systemctl status checkout-api. Read the line that starts with fatal.',
      'Compare the name in the error with the names in /etc/checkout/checkout.env. /opt/checkout/CHANGELOG explains the difference.',
      'Rename DB_URL to DATABASE_URL in the file, restart the service, then enable it.',
    ],
    solution: ['systemctl status checkout-api', 'cat /etc/checkout/checkout.env', "sudo sed -i 's/^DB_URL=/DATABASE_URL=/' /etc/checkout/checkout.env", 'sudo systemctl restart checkout-api', 'curl -i http://localhost:8080/health', 'sudo systemctl enable checkout-api'],
    lesson: 'Read the log before you restart. A restart without a fix only repeats the failure. And running now is not the same as starting at boot.',
    real: 'After the fix, change the source of the configuration too: the repository, template or pipeline that wrote the file. Otherwise the next release breaks it again.',
    interview: [
      { q: 'A service fails right after a release. What are your first steps?', a: 'Check its status and logs, find what changed in the release, decide between a quick fix and a rollback, restore service, then fix the cause at its source.' },
      { q: 'What is the difference between systemctl start and systemctl enable?', a: 'start runs it now. enable makes it run at boot. You usually want both.' },
      { q: 'How do you prove that a service is healthy?', a: 'Request its health endpoint from where its users are, not only from the server itself, and watch error rates for a while.' },
    ],
    sources: [man('systemctl', 1), man('journalctl', 1), man('systemd.service', 5)],
  },
  {
    id: 'port-conflict',
    title: 'Find what is using the port',
    tier: 'beginner',
    minutes: 20,
    skills: ['linux', 'networking'],
    ticket: {
      from: 'Inventory team',
      ask: 'inventory-api cannot start on port 8080. Find out what took the port, stop only that, and start inventory-api. Leave the monitoring agent alone.',
      why: 'The warehouse scanners need this service before the next shift.',
    },
    learn: [
      ['sudo ss -tlnp', 'lists listening ports and the program behind each one'],
      ['ps -f -p PID', 'shows details of one process'],
      ['kill PID', 'asks a process to stop and lets it clean up'],
      ['kill -9 PID', 'ends it at once. Use it only when asking failed.'],
    ],
    setup(m) {
      app(m, 'inventory', 991, '/opt/inventory/inventory-api');
      m.addUser('deploy', 1003);
      const stray = m.proc('deploy', 'python3 -m http.server 8080 --directory /tmp/test-build');
      m.listeners.push({ port: 8080, addr: '0.0.0.0', pid: stray.pid, name: 'python3', handle: () => ({ status: 200, body: '<h1>Directory listing</h1>\n' }) });
      const agent = m.proc('root', '/usr/local/bin/metrics-agent --listen 9100');
      m.listeners.push({ port: 9100, addr: '127.0.0.1', pid: agent.pid, name: 'metrics-agent', handle: health });
      m.vars['agent'] = String(agent.pid);
      m.programs['/opt/inventory/inventory-api'] = (x) => (x.listeners.some((l) => l.port === 8080) ? { fail: ['listen tcp :8080: bind: address already in use'] } : { logs: ['listening on :8080'], listen: { port: 8080, handle: health } });
      m.install('inventory-api', unit('Inventory API', '/opt/inventory/inventory-api', 'inventory'), { start: true });
    },
    checks: [
      { text: 'inventory-api is running', test: (m) => active(m, 'inventory-api') },
      { text: 'Port 8080 belongs to inventory-api', test: (m) => m.listeners.find((l) => l.port === 8080)?.name === 'inventory-api' },
      { text: 'The monitoring agent was not stopped', test: (m) => m.procs.some((p) => String(p.pid) === m.vars['agent']) },
    ],
    hints: [
      'systemctl status inventory-api says the address is already in use. sudo ss -tlnp shows who uses it.',
      'Look the process up before you stop it: ps -f -p with the number from ss. Is it a service or something left behind?',
      'It is a forgotten test server. Stop it with sudo kill and its number, then start inventory-api.',
    ],
    solution: ['systemctl status inventory-api', 'sudo ss -tlnp', 'ps aux | grep http.server', 'sudo kill $(pgrep -f http.server)', 'sudo systemctl start inventory-api', 'curl http://localhost:8080/health'],
    lesson: 'Identify before you kill. The process on your port may be someone’s production service.',
    real: 'Then ask why a test server ran here at all. Test work belongs in a separate environment, and its account may have more access than it needs.',
    interview: [
      { q: 'How do you find which process listens on a port?', a: 'ss -tlnp with sudo. Without sudo you only see process names for your own processes.' },
      { q: 'What is the difference between SIGTERM and SIGKILL?', a: 'SIGTERM asks the process to stop, so it can finish work and close files. SIGKILL ends it at once with no cleanup.' },
      { q: 'A service listens on 127.0.0.1:8080. Can another server reach it?', a: 'No. 127.0.0.1 accepts connections from the same machine only. It must listen on a network address, and the firewall must allow it.' },
    ],
    sources: [man('ss', 8), man('kill', 1)],
  },
  {
    id: 'disk-full',
    title: 'Recover a server with a full disk',
    tier: 'intermediate',
    minutes: 30,
    skills: ['linux', 'incident', 'observability'],
    ticket: {
      from: 'Monitoring',
      ask: 'The disk on web-01 is 100% full and orders-api cannot write. Bring usage below 50%. Do not delete anything in /var/lib/orders, and keep orders-api running throughout.',
      why: 'Orders are being lost. /var/lib/orders is the only copy of today’s data.',
    },
    learn: [
      ['df -h', 'shows how full each disk is'],
      ['sudo du -h -d 1 /var', 'shows the size of each folder one level down'],
      ['sudo find / -size +1G', 'finds files larger than 1 GB'],
      ['sudo truncate -s 0 FILE', 'empties a file while a program still has it open'],
      ['sudo lsof +L1', 'lists deleted files that a program still holds open'],
    ],
    setup(m) {
      app(m, 'orders', 993, '/opt/orders/orders-api');
      app(m, 'reports', 992, '/opt/reports/report-worker');
      m.write('/var/lib/orders/orders.db', 'order data\n', { owner: 'orders', group: 'orders', size: 1.5 * GB });
      m.write('/var/log/orders/debug.log', 'DEBUG cart=118 step=1\nDEBUG cart=118 step=2\n', { owner: 'orders', group: 'orders', size: 14 * GB });
      m.write('/var/log/reports/export.log', 'export row\n', { owner: 'reports', group: 'reports', size: 8.6 * GB });
      m.programs['/opt/orders/orders-api'] = () => ({ logs: ['listening on :8080'], listen: { port: 8080, handle: health }, open: ['/var/log/orders/debug.log'] });
      m.programs['/opt/reports/report-worker'] = () => ({ logs: ['waiting for jobs'], open: ['/var/log/reports/export.log'] });
      m.install('orders-api', unit('Orders API', '/opt/orders/orders-api', 'orders'), { start: true });
      m.install('report-worker', unit('Report worker', '/opt/reports/report-worker', 'reports'), { start: true });
      m.vars['ordersPid'] = String(m.services.get('orders-api')!.pid);
      m.parent('/var/log/reports/export.log')[0]!.kids.delete('export.log');
      m.log('orders-api', 'orders-api', Number(m.vars['ordersPid']), 'write failed: No space left on device', true);
      m.write('/home/ops/handover.txt', 'Night shift: deleted /var/log/reports/export.log but df did not change?? Going home.\n', { owner: 'ops', group: 'ops' });
    },
    checks: [
      { text: 'Disk usage is below 50%', test: (m) => m.used() / m.disk.size < 0.5 },
      { text: 'orders-api kept running the whole time', test: (m) => active(m, 'orders-api') && String(m.services.get('orders-api')!.pid) === m.vars['ordersPid'] },
      { text: 'The order data is untouched', test: (m) => (m.get('/var/lib/orders/orders.db') as { size?: number } | undefined)?.size === 1.5 * GB },
      { text: 'No deleted file is still holding space', test: (m) => m.ghosts().length === 0 },
      { text: 'report-worker is running', test: (m) => active(m, 'report-worker') },
    ],
    hints: [
      'Read the night shift note in your home folder. Then compare df -h with sudo du -sh /. They do not agree.',
      'Deleting a file does not free its space while a program has it open. Empty the large log with truncate instead of rm.',
      'sudo lsof +L1 shows the deleted file and who holds it. Restarting that one service releases the space.',
    ],
    solution: ['cat ~/handover.txt', 'df -h', 'sudo find /var -size +1G', 'sudo truncate -s 0 /var/log/orders/debug.log', 'sudo lsof +L1', 'sudo systemctl restart report-worker', 'df -h'],
    lesson: 'A deleted file keeps its space until the last program closes it. When df and du disagree, look for deleted files that are still open.',
    real: 'Prevent the repeat: rotate logs, turn off debug logging in production, and alert at 80% instead of 100%.',
    interview: [
      { q: 'df says the disk is full but du finds little. Why?', a: 'Usually a process still holds a deleted file open. lsof +L1 shows it. Restarting or signalling the process frees the space.' },
      { q: 'Why truncate an active log instead of deleting it?', a: 'The program keeps writing to the same open file. Truncating frees the space now. Deleting hides the file and frees nothing until the program closes it.' },
      { q: 'How do you stop this from happening again?', a: 'Log rotation with size limits, a sensible log level, shipping logs off the server, and an alert well before the disk is full.' },
    ],
    sources: [man('df', 1), man('du', 1), man('truncate', 1), man('logrotate', 8)],
  },
  {
    id: 'user-access',
    title: 'Offboard one engineer, onboard another',
    tier: 'intermediate',
    minutes: 30,
    skills: ['linux', 'identity'],
    ticket: {
      from: 'People operations',
      ask: 'dmarsh left today: block every way in, remove admin rights, and keep the home folder for audit. lreyes starts today: create the account with a home folder, the bash shell and the platform group, and install the public key from /srv/keys/lreyes.pub.',
      why: 'Former staff with working access are a common audit finding.',
    },
    learn: [
      ['id NAME', 'shows an account and its groups'],
      ['sudo usermod -L NAME', 'locks the password'],
      ['sudo usermod -s /usr/sbin/nologin NAME', 'removes the login shell'],
      ['sudo gpasswd -d NAME sudo', 'removes the account from the sudo group'],
      ['sudo useradd -m -s /bin/bash -G platform NAME', 'creates an account with a home folder and a group'],
    ],
    setup(m) {
      m.addGroup('platform', 1500);
      m.addUser('dmarsh', 1004);
      m.groups.get('sudo')!.members.add('dmarsh');
      m.groups.get('platform')!.members.add('dmarsh');
      m.mkdirp('/home/dmarsh/.ssh', { owner: 'dmarsh', group: 'dmarsh', mode: 0o700 });
      m.write('/home/dmarsh/.ssh/authorized_keys', 'ssh-ed25519 EXAMPLE-KEY-NOT-REAL dmarsh@laptop\n', { owner: 'dmarsh', group: 'dmarsh', mode: 0o600 });
      m.write('/home/dmarsh/migration-notes.md', 'Keep for audit.\n', { owner: 'dmarsh', group: 'dmarsh' });
      m.write('/srv/keys/lreyes.pub', 'ssh-ed25519 EXAMPLE-KEY-NOT-REAL lreyes@laptop\n');
    },
    checks: [
      { text: 'dmarsh cannot sign in with a password', test: (m) => !!m.users.get('dmarsh')?.locked },
      { text: 'dmarsh cannot sign in with the old SSH key', test: (m) => !m.read('/home/dmarsh/.ssh/authorized_keys').trim() },
      { text: 'dmarsh has no login shell and no admin rights', test: (m) => /nologin|false/.test(m.users.get('dmarsh')?.shell ?? '') && !m.groupsOf('dmarsh').includes('sudo') },
      { text: 'The dmarsh home folder is kept', test: (m) => !!m.get('/home/dmarsh/migration-notes.md') },
      { text: 'lreyes exists with bash, a home folder and the platform group', test: (m) => m.users.get('lreyes')?.shell === '/bin/bash' && m.get('/home/lreyes')?.t === 'd' && m.groupsOf('lreyes').includes('platform') },
      {
        text: 'The lreyes key is installed, owned by lreyes, and private',
        test: (m) => {
          const d = m.get('/home/lreyes/.ssh');
          const k = m.get('/home/lreyes/.ssh/authorized_keys');
          return !!d && !!k && m.read('/home/lreyes/.ssh/authorized_keys').includes('lreyes@laptop') && d.owner === 'lreyes' && k.owner === 'lreyes' && (d.mode & 0o077) === 0 && (k.mode & 0o077) === 0;
        },
      },
    ],
    hints: [
      'Locking the password does not stop SSH keys. Count the ways in: password, key, shell and group membership.',
      'Create lreyes first, then make /home/lreyes/.ssh and copy the key to authorized_keys inside it.',
      'Files you create with sudo belong to root. Finish with chown -R lreyes:lreyes, chmod 700 on .ssh and chmod 600 on the key file.',
    ],
    solution: ['id dmarsh', 'sudo usermod -L -s /usr/sbin/nologin dmarsh', 'sudo gpasswd -d dmarsh sudo', 'sudo rm /home/dmarsh/.ssh/authorized_keys', 'sudo useradd -m -s /bin/bash -G platform lreyes', 'sudo mkdir -p /home/lreyes/.ssh', 'sudo cp /srv/keys/lreyes.pub /home/lreyes/.ssh/authorized_keys', 'sudo chown -R lreyes:lreyes /home/lreyes/.ssh', 'sudo chmod 700 /home/lreyes/.ssh', 'sudo chmod 600 /home/lreyes/.ssh/authorized_keys', 'id lreyes'],
    lesson: 'An account has several ways in. Offboarding means closing all of them, not only the password.',
    real: 'Larger teams avoid local accounts. People sign in with a central identity such as Microsoft Entra ID, so one disabled account blocks new sign-ins to every connected system.',
    interview: [
      { q: 'You locked a user’s password. Can the user still get in?', a: 'Yes, possibly: with an SSH key, an open session or a scheduled job. Remove keys, end sessions and review jobs too.' },
      { q: 'Why does SSH reject a key file with open permissions?', a: 'If others can change the file or its folder, they could add their own key. OpenSSH refuses it by default.' },
      { q: 'What is the risk of usermod -G without -a?', a: 'It replaces the whole list of extra groups. You can remove someone’s access, or your own sudo rights, by accident.' },
    ],
    sources: [man('useradd', 8), man('usermod', 8)],
  },
  {
    id: 'ssh-hardening',
    title: 'Close the weak ways into SSH',
    tier: 'intermediate',
    minutes: 25,
    skills: ['linux', 'networking', 'identity'],
    ticket: {
      from: 'Security review',
      ask: 'web-01 still accepts passwords and root logins over SSH. Turn both off without breaking SSH. Someone already added the right lines at the end of /etc/ssh/sshd_config, but the scanner still fails.',
      why: 'Password guessing against this server runs all day.',
    },
    learn: [
      ['sudo sshd -T', 'prints the settings SSH would really use'],
      ['sudo sshd -t', 'checks the file for mistakes. Silence means it is valid.'],
      ['grep -n WORD FILE', 'shows every matching line with its number'],
      ['sudo systemctl reload ssh', 'applies the new file'],
    ],
    setup(m) {
      m.kill(801);
      binary(m, '/usr/sbin/sshd');
      m.write('/etc/ssh/sshd_config', '# SSH server configuration\nPort 22\nPermitRootLogin yes\nPubkeyAuthentication yes\nPasswordAuthentication yes\nUsePAM yes\nX11Forwarding no\nSubsystem sftp /usr/lib/openssh/sftp-server\n\n# Added for the security review\nPermitRootLogin no\nPasswordAuthentication no\n');
      m.programs['/usr/sbin/sshd'] = (x) => {
        const { values, error } = sshConfig(x);
        if (error) return { fail: [error] };
        x.vars['sshd'] = JSON.stringify(values);
        return { logs: ['Server listening on 0.0.0.0 port 22.'], listen: { port: Number(values['port'] ?? 22), handle: () => ({ status: 0, body: '' }) } };
      };
      m.install('ssh', unit('OpenBSD Secure Shell server', '/usr/sbin/sshd -D', 'root'), { start: true });
    },
    checks: [
      { text: 'Root login is off', test: (m) => sshConfig(m).values['permitrootlogin'] === 'no' },
      { text: 'Password login is off', test: (m) => sshConfig(m).values['passwordauthentication'] === 'no' },
      { text: 'Key login still works', test: (m) => !sshConfig(m).error && sshConfig(m).values['pubkeyauthentication'] !== 'no' },
      { text: 'SSH is running with the settings now in the file', test: (m) => active(m, 'ssh') && m.vars['sshd'] === JSON.stringify(sshConfig(m).values) },
    ],
    hints: [
      'sudo sshd -T shows the real result. Then use grep -n to list every PasswordAuthentication line in the file.',
      'SSH uses the first value it finds for each keyword. Lines added at the end cannot override earlier ones.',
      'Change the first lines to no, check with sudo sshd -t, then reload the ssh service.',
    ],
    solution: ['sudo sshd -T | grep -E "passwordauth|permitroot"', 'grep -n -E "PasswordAuth|PermitRoot" /etc/ssh/sshd_config', "sudo sed -i 's/^PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config", "sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config", 'sudo sshd -t', 'sudo systemctl reload ssh', 'sudo sshd -T | grep passwordauth'],
    lesson: 'Check the effective settings, not the file you think is in charge. For SSH, the first value wins.',
    real: 'Keep your current session open while you test a second login. If the new settings lock you out, the open session is your way back.',
    interview: [
      { q: 'How do you change SSH settings on a remote server safely?', a: 'Validate with sshd -t, keep an existing session open, reload, then test a new login before closing the old one.' },
      { q: 'How would you avoid exposing SSH to the internet at all?', a: 'Use a bastion or a managed access service, a VPN, or a private network, and limit the firewall to known sources.' },
      { q: 'Two lines set the same SSH option. Which applies?', a: 'The first value obtained. sshd -T prints the effective result.' },
    ],
    sources: [man('sshd_config', 5)],
  },
  {
    id: 'name-resolution',
    title: 'Trace a name that points to the wrong place',
    tier: 'intermediate',
    minutes: 25,
    skills: ['linux', 'networking', 'incident'],
    ticket: {
      from: 'Orders team',
      ask: 'orders-worker lost its database after the database moved last night. DNS was updated and works from other servers, but this server still connects to the old address. Fix it.',
      why: 'Orders queue up and nobody ships them.',
    },
    learn: [
      ['dig +short NAME', 'asks DNS for the address'],
      ['getent hosts NAME', 'shows the address programs on this server really get'],
      ['cat /etc/hosts', 'shows names fixed by hand on this server'],
      ['journalctl -u NAME', 'shows what the service tried to reach'],
    ],
    setup(m) {
      app(m, 'orders', 993, '/opt/orders/orders-worker');
      m.dns['db.internal.example'] = '10.20.3.7';
      m.remote['10.20.3.7:5432'] = () => ({ status: 200, body: '' });
      m.write('/etc/hosts', '127.0.0.1 localhost\n127.0.1.1 web-01\n10.20.9.9 db.internal.example # temporary, remove after the 2024 migration\n');
      m.programs['/opt/orders/orders-worker'] = (x) => {
        const ip = x.resolve('db.internal.example');
        return typeof x.http('db.internal.example', 5432, '/') === 'string' ? { fail: [`connect to db.internal.example (${ip ?? 'unresolved'}) port 5432: Connection timed out`] } : { logs: [`connected to db.internal.example (${ip})`, 'waiting for jobs'] };
      };
      m.install('orders-worker', unit('Orders worker', '/opt/orders/orders-worker', 'orders'), { start: true });
    },
    checks: [
      { text: 'orders-worker is running', test: (m) => active(m, 'orders-worker') },
      { text: 'This server finds the database through DNS', test: (m) => !m.hostsEntry('db.internal.example') && m.resolve('db.internal.example') === '10.20.3.7' },
      { text: 'localhost still works', test: (m) => m.hostsEntry('localhost') === '127.0.0.1' },
    ],
    hints: [
      'The log shows the address the service tried. Compare it with dig +short db.internal.example.',
      'dig asks DNS directly. getent hosts asks the way programs do, and that checks /etc/hosts first.',
      'Remove the old line from /etc/hosts. Changing it to the new address would fail again at the next move.',
    ],
    solution: ['journalctl -u orders-worker -n 5', 'dig +short db.internal.example', 'getent hosts db.internal.example', 'cat /etc/hosts', "sudo sed -i '/db.internal.example/d' /etc/hosts", 'sudo systemctl restart orders-worker', 'systemctl is-active orders-worker'],
    lesson: 'dig can be right while your program is wrong. Programs usually read /etc/hosts before they ask DNS.',
    real: 'The same symptom in the cloud often comes from a private DNS zone that is not linked to the network. The method is the same: compare what DNS says with what the server gets.',
    interview: [
      { q: 'dig returns the right address but the application connects to the wrong one. Why?', a: 'The application uses the system resolver, which can read /etc/hosts or a cache first. Compare with getent hosts.' },
      { q: 'How do timeout and connection refused differ?', a: 'Refused means the machine answered and nothing listens on that port. A timeout means no answer, often a firewall, a wrong address or a host that is down.' },
      { q: 'Why are fixed entries in /etc/hosts risky?', a: 'They override DNS on one server only, nobody remembers them, and they break silently when the address changes.' },
    ],
    sources: [man('hosts', 5), man('getent', 1), man('resolv.conf', 5)],
  },
  {
    id: 'systemd-unit',
    title: 'Run a program as a proper service',
    tier: 'intermediate',
    minutes: 30,
    skills: ['linux', 'automation'],
    ticket: {
      from: 'Messaging team',
      ask: 'We start /opt/notifier/notifier by hand and it dies when we log out. Make it a systemd service called notifier. It must run as the notifier account, restart when it fails, and start at boot.',
      why: 'Last week nobody got alerts for nine hours because a laptop went to sleep.',
    },
    learn: [
      ['sudo nano /etc/systemd/system/NAME.service', 'opens an editor to create the unit file'],
      ['sudo systemctl daemon-reload', 'makes systemd read new or changed unit files'],
      ['sudo systemctl enable --now NAME', 'starts it now and at every boot'],
      ['systemctl cat NAME', 'prints the unit file of a service'],
    ],
    setup(m) {
      app(m, 'notifier', 990, '/opt/notifier/notifier');
      m.programs['/opt/notifier/notifier'] = () => ({ logs: ['listening on :8085'], listen: { port: 8085, handle: health } });
      m.write('/opt/notifier/README', 'Start: /opt/notifier/notifier\nIt stays in the foreground and listens on 8085.\nNever run it as root.\n');
    },
    checks: [
      { text: 'The notifier service is running', test: (m) => active(m, 'notifier') && get(m, 8085) === 200 },
      { text: 'It runs as the notifier account', test: (m) => m.procs.find((p) => p.pid === m.services.get('notifier')?.pid)?.user === 'notifier' },
      { text: 'It restarts when it fails', test: (m) => ['on-failure', 'always'].includes(loaded(m, 'notifier')['Service.Restart'] ?? '') },
      { text: 'It starts at boot', test: (m) => !!m.services.get('notifier')?.enabled },
    ],
    hints: [
      'A unit file has three sections: [Unit], [Service] and [Install]. Create /etc/systemd/system/notifier.service.',
      'In [Service] you need ExecStart, User and Restart. In [Install] you need WantedBy=multi-user.target.',
      'Run sudo systemctl daemon-reload first, then sudo systemctl enable --now notifier.',
    ],
    solution: [
      'cat /opt/notifier/README',
      "sudo tee /etc/systemd/system/notifier.service <<'EOF'\n[Unit]\nDescription=Notifier\nAfter=network.target\n\n[Service]\nExecStart=/opt/notifier/notifier\nUser=notifier\nRestart=on-failure\n\n[Install]\nWantedBy=multi-user.target\nEOF",
      'sudo systemctl daemon-reload',
      'sudo systemctl enable --now notifier',
      'systemctl status notifier',
      'curl http://localhost:8085/health',
    ],
    lesson: 'A service manager gives a program four things a terminal cannot: start at boot, restart on failure, its own account and one place for logs.',
    real: 'Keep the unit file in Git and install it with your configuration tool or image build. A unit typed on one server is lost with that server.',
    interview: [
      { q: 'What does systemctl daemon-reload do?', a: 'It makes systemd read unit files again. It does not restart running services.' },
      { q: 'Why run a service as its own account?', a: 'If the program is compromised, the attacker gets only that account’s access, not root.' },
      { q: 'When would you use Restart=always instead of on-failure?', a: 'For a program that must never stop, even when it exits cleanly. on-failure leaves a clean exit alone.' },
    ],
    sources: [man('systemd.service', 5), man('systemctl', 1)],
  },
  {
    id: 'backup-timer',
    title: 'Schedule a backup and prove it works',
    tier: 'advanced',
    minutes: 30,
    skills: ['linux', 'automation', 'recovery'],
    ticket: {
      from: 'Database team',
      ask: 'Run /usr/local/bin/backup-db.sh every night at 02:00 with a systemd timer called backup-db. If the server is off at 02:00, it must run at the next start. Show one successful backup today.',
      why: 'The old scheduled job failed silently for two months.',
    },
    learn: [
      ['Type=oneshot', 'tells systemd that the program runs once and finishes'],
      ['OnCalendar=*-*-* 02:00:00', 'means every day at 02:00'],
      ['Persistent=true', 'runs a missed job at the next start'],
      ['systemctl list-timers', 'shows scheduled timers'],
      ['ls -l /var/backups', 'checks that the result really exists'],
    ],
    setup(m) {
      m.mkdirp('/var/backups');
      m.write('/var/lib/app/app.db', 'customer records\n');
      m.write('/usr/local/bin/backup-db.sh', '#!/bin/bash\nset -e\ntarget=/var/backups/app-$(date +%F).db\ncp /var/lib/app/app.db "$target"\necho "backup written to $target"\n', { mode: 0o644 });
    },
    checks: [
      { text: 'backup-db.service runs the script once and finishes', test: (m) => loaded(m, 'backup-db')['Service.Type'] === 'oneshot' && (loaded(m, 'backup-db')['Service.ExecStart'] ?? '').includes('/usr/local/bin/backup-db.sh') },
      { text: 'The timer runs every day at 02:00 and catches up after downtime', test: (m) => /^(\*-\*-\* )?0?2:00(:00)?$/.test(loaded(m, 'backup-db.timer')['Timer.OnCalendar'] ?? '') && /^(true|yes)$/.test(loaded(m, 'backup-db.timer')['Timer.Persistent'] ?? '') },
      { text: 'The timer is active now and at boot', test: (m) => active(m, 'backup-db.timer') && !!m.services.get('backup-db.timer')?.enabled },
      { text: 'Today’s backup exists and matches the data', test: (m) => m.read('/var/backups/app-2026-12-16.db') === 'customer records\n' },
      { text: 'The service itself produced the backup', test: (m) => m.journal.some((j) => j.unit === 'backup-db' && j.msg.startsWith('backup written')) },
    ],
    hints: [
      'You need two files in /etc/systemd/system: backup-db.service for the work and backup-db.timer for the schedule.',
      'Start the service once by hand. If it reports a permission problem, look at ls -l /usr/local/bin/backup-db.sh.',
      'Enable the timer, not the service: sudo systemctl enable --now backup-db.timer. The timer needs an [Install] section with WantedBy=timers.target.',
    ],
    solution: [
      'sudo chmod 755 /usr/local/bin/backup-db.sh',
      "sudo tee /etc/systemd/system/backup-db.service <<'EOF'\n[Unit]\nDescription=Database backup\n\n[Service]\nType=oneshot\nExecStart=/usr/local/bin/backup-db.sh\nEOF",
      "sudo tee /etc/systemd/system/backup-db.timer <<'EOF'\n[Unit]\nDescription=Nightly database backup\n\n[Timer]\nOnCalendar=*-*-* 02:00:00\nPersistent=true\n\n[Install]\nWantedBy=timers.target\nEOF",
      'sudo systemctl daemon-reload',
      'sudo systemctl start backup-db',
      'ls -l /var/backups',
      'sudo systemctl enable --now backup-db.timer',
      'systemctl list-timers',
    ],
    lesson: 'A schedule is not a backup. Run the job once, look at the result, and alert when it fails.',
    real: 'Copy backups off the server and practise a restore. A backup on the same disk is lost together with the data.',
    interview: [
      { q: 'Why choose a systemd timer over cron?', a: 'Its output goes to the journal, it can catch up after downtime, and it can depend on other services. Cron is simpler and still common.' },
      { q: 'How do you know that a backup works?', a: 'You restore it somewhere and check the data. A finished job only proves that the job finished.' },
      { q: 'What does set -e do in a script?', a: 'It stops the script when a command fails, so a later step does not hide the error. It has exceptions, for example inside an if condition.' },
    ],
    sources: [man('systemd.timer', 5), man('systemd.service', 5)],
  },
  {
    id: 'health-script',
    title: 'Write a health check the pipeline can trust',
    tier: 'advanced',
    minutes: 35,
    skills: ['linux', 'shell', 'automation', 'cicd'],
    ticket: {
      from: 'Release team',
      ask: 'Write /home/ops/check.sh. For every host in /srv/hosts.txt, request http://HOST:8080/health. Print OK HOST when it answers 200 and FAIL HOST when it does not. Exit with code 0 only when every host is healthy.',
      why: 'The pipeline stops a release when a script returns a code other than 0. It cannot read your messages.',
    },
    learn: [
      ['#!/bin/bash', 'the first line: which program runs this file'],
      ['for h in $(cat FILE); do ... done', 'repeats the commands for each word in the file'],
      ['if curl -fs URL > /dev/null; then', 'is true only when the request succeeds. -f makes HTTP errors fail.'],
      ['exit 1', 'ends the script and reports a failure'],
      ['echo $?', 'shows the exit code of the last command'],
    ],
    setup(m) {
      m.write('/srv/hosts.txt', 'app-1.internal.example\napp-2.internal.example\napp-3.internal.example\n');
      for (let i = 1; i <= 3; i++) {
        m.dns[`app-${i}.internal.example`] = `10.20.4.${i}`;
        m.remote[`10.20.4.${i}:8080`] = i === 2 ? () => ({ status: 503, body: '{"status":"starting"}\n' }) : health;
      }
    },
    checks: [
      { text: 'check.sh exists and can be executed', test: (m) => ((m.get('/home/ops/check.sh')?.mode ?? 0) & 0o100) > 0 && m.read('/home/ops/check.sh').startsWith('#!') },
      {
        text: 'It reports OK and FAIL for the right hosts',
        test: (m) => {
          const r = new Shell(m).run('/home/ops/check.sh');
          return /^OK app-1\.internal\.example$/m.test(r.out) && /^FAIL app-2\.internal\.example$/m.test(r.out) && /^OK app-3\.internal\.example$/m.test(r.out);
        },
      },
      { text: 'It returns a failure code when one host is down', test: (m) => !!m.get('/home/ops/check.sh') && ![0, 126, 127].includes(new Shell(m).run('/home/ops/check.sh').code) },
      {
        text: 'It returns 0 when every host is healthy, with any list of hosts',
        test: (m) => {
          const keep = m.read('/srv/hosts.txt');
          m.write('/srv/hosts.txt', 'app-3.internal.example\napp-1.internal.example\n');
          const r = new Shell(m).run('/home/ops/check.sh');
          m.write('/srv/hosts.txt', keep);
          return r.code === 0 && /OK app-3/.test(r.out) && !/app-2/.test(r.out);
        },
      },
    ],
    hints: [
      'Build it in steps. First print every host in a loop, then add the curl, then the exit code.',
      'Keep a variable such as failed=0 and set it to 1 inside the else branch. After the loop, run exit $failed.',
      'app-2 answers, but with code 503. Without -f, curl calls that a success.',
    ],
    solution: [
      "cat > ~/check.sh <<'EOF'\n#!/bin/bash\nfailed=0\nfor h in $(cat /srv/hosts.txt); do\n  if curl -fs \"http://$h:8080/health\" > /dev/null; then\n    echo \"OK $h\"\n  else\n    echo \"FAIL $h\"\n    failed=1\n  fi\ndone\nexit $failed\nEOF",
      'chmod +x ~/check.sh',
      '~/check.sh',
      'echo $?',
    ],
    lesson: 'Machines read exit codes, people read messages. A script used in automation needs both to be right.',
    real: 'Add a time limit to each request and keep the script in Git with a test. Once it grows past a page, move it to Python.',
    interview: [
      { q: 'Why does the exit code of a script matter?', a: 'Pipelines, schedulers and other scripts use it to decide whether to continue. 0 means success and anything else means failure.' },
      { q: 'curl returned an error page but the script continued. Why?', a: 'curl treats any HTTP response as success unless you pass -f or check the status code yourself.' },
      { q: 'When do you stop using Bash?', a: 'When you need data structures, real error handling or tests. Bash is best for short glue between commands.' },
    ],
    sources: [man('curl', 1), { title: 'Bash reference manual', url: 'https://www.gnu.org/software/bash/manual/bash.html' }],
  },
  {
    id: 'night-incident',
    title: 'Restore the storefront at 03:12',
    tier: 'advanced',
    minutes: 45,
    skills: ['linux', 'incident', 'networking', 'observability'],
    ticket: {
      from: 'On-call page',
      ask: 'The storefront returns errors. Restore http://localhost/ with a 200 answer. More than one thing is broken. Then write /home/ops/incident.md with the headings Cause, Fix and Prevention.',
      why: 'You are the only engineer awake. In the morning, the team needs to know what happened.',
    },
    learn: [
      ['curl -i http://localhost/', 'shows what users see'],
      ['systemctl --failed', 'lists services that failed'],
      ['journalctl -p err', 'shows errors only'],
      ['df -h', 'always worth a look when things fail for no clear reason'],
    ],
    setup(m) {
      m.now = Date.UTC(2026, 11, 16, 3, 12, 7);
      app(m, 'storefront', 989, '/opt/storefront/storefront-api');
      m.addUser('intern', 1002);
      binary(m, '/usr/sbin/edge-proxy');
      m.write('/etc/storefront/tls.key', 'example key, not real\n', { mode: 0o600 });
      m.write('/etc/edge/edge.conf', '# edge-proxy\nlisten 80\nupstream 127.0.0.1:3001\n');
      m.write('/etc/storefront/app.conf', 'port=3000\ntls_key=/etc/storefront/tls.key\n');
      m.write('/var/log/storefront/trace.log', 'TRACE request\n', { owner: 'storefront', group: 'storefront', size: 24 * GB });
      m.programs['/opt/storefront/storefront-api'] = (x, u) => {
        if (x.full()) return { fail: ['cannot write /run/storefront.pid: No space left on device'] };
        if (!x.canRead(u['Service.User']!, '/etc/storefront/tls.key')) return { fail: ['cannot read /etc/storefront/tls.key: Permission denied'] };
        return { logs: ['listening on 127.0.0.1:3000'], listen: { port: 3000, addr: '127.0.0.1', handle: health } };
      };
      m.programs['/usr/sbin/edge-proxy'] = (x) => {
        const port = Number(/upstream 127\.0\.0\.1:(\d+)/.exec(x.read('/etc/edge/edge.conf'))?.[1] ?? 0);
        return {
          logs: [`proxy :80 -> 127.0.0.1:${port}`],
          listen: {
            port: 80,
            handle: (p) => {
              const r = x.http('127.0.0.1', port, p);
              return typeof r === 'string' ? { status: 502, body: `<h1>502 Bad Gateway</h1>\n<p>upstream 127.0.0.1:${port} refused the connection</p>\n` } : r;
            },
          },
        };
      };
      m.install('storefront-api', unit('Storefront API', '/opt/storefront/storefront-api', 'storefront', 'Restart=on-failure\n'), { start: true });
      m.install('edge-proxy', unit('Edge proxy', '/usr/sbin/edge-proxy', 'root'), { start: true });
    },
    checks: [
      { text: 'http://localhost/ answers 200', test: (m) => get(m, 80, '/') === 200 },
      { text: 'storefront-api and edge-proxy are both running', test: (m) => active(m, 'storefront-api') && active(m, 'edge-proxy') },
      { text: 'Disk usage is below 80%', test: (m) => m.used() / m.disk.size < 0.8 },
      { text: 'The TLS key is still private', test: (m) => !!m.get('/etc/storefront/tls.key') && !m.canRead('intern', '/etc/storefront/tls.key') },
      {
        text: 'incident.md explains the cause, the fix and the prevention',
        test: (m) => {
          const t = m.read('/home/ops/incident.md');
          return /cause/i.test(t) && /fix/i.test(t) && /prevention/i.test(t) && t.length > 120;
        },
      },
    ],
    hints: [
      'Follow the request: curl, then edge-proxy, then storefront-api. systemctl --failed shows where it stops.',
      'Fix one error, restart, read the next one. The first is disk space. The second is access to the key file.',
      'When storefront-api runs and you still get 502, compare its port with the upstream in /etc/edge/edge.conf.',
    ],
    solution: [
      'curl -i http://localhost/',
      'systemctl --failed',
      'journalctl -u storefront-api -n 5',
      'df -h',
      'sudo find /var -size +1G',
      'sudo truncate -s 0 /var/log/storefront/trace.log',
      'sudo systemctl restart storefront-api',
      'journalctl -u storefront-api -n 4',
      'sudo chown root:storefront /etc/storefront/tls.key',
      'sudo chmod 640 /etc/storefront/tls.key',
      'sudo systemctl restart storefront-api',
      'cat /etc/storefront/app.conf /etc/edge/edge.conf',
      "sudo sed -i 's/:3001/:3000/' /etc/edge/edge.conf",
      'sudo systemctl restart edge-proxy',
      'curl -i http://localhost/',
      "cat > ~/incident.md <<'EOF'\n# Storefront outage, 16 December 2026\n\n## Cause\nTrace logging filled the disk. The key file and the proxy port were also wrong, so a restart could not recover.\n\n## Fix\nEmptied the trace log, gave the storefront group read access to the key, and corrected the upstream port.\n\n## Prevention\nAlert at 80% disk use, rotate logs, and keep both configuration files in Git.\nEOF",
    ],
    lesson: 'Large outages are often several small faults in a row. Follow the request, fix one thing, test again, and write down what you did.',
    real: 'Post short updates while you work, even when you have no answer yet. In the review, look for weak systems and not for someone to blame.',
    interview: [
      { q: 'Describe how you handle a production incident.', a: 'Confirm the impact, tell people, find the failing step, restore service first, then find the root cause, and finish with a written review and follow-up tasks.' },
      { q: 'What belongs in an incident review?', a: 'Impact, timeline, causes, what helped, what did not, and owned actions with dates. No blame.' },
      { q: 'Would you restore service or find the root cause first?', a: 'Restore first. Save logs and evidence on the way, so you can still find the cause afterwards.' },
    ],
    sources: [man('journalctl', 1), man('systemctl', 1), { title: 'Google SRE book: postmortem culture', url: 'https://sre.google/sre-book/postmortem-culture/' }],
  },
];
