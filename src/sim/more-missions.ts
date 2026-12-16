import { active, app, get, health, man, unit } from './core-missions';
import { nginxConfig, sha256 } from './extra';
import { clean, headTree, history, seedRepo } from './git';
import type { Machine } from './machine';
import type { Mission } from './mission';
import { Shell } from './shell';

const gitDoc = (name: string) => ({ title: `git-${name} documentation`, url: `https://git-scm.com/docs/git-${name}` });
const kids = (m: Machine, path: string) => {
  const d = m.get(path);
  return d?.t === 'd' ? [...d.kids.keys()] : [];
};
const LEAKED = 'sk_example_4f1d2c9b77a0';

export const moreMissions: Mission[] = [
  {
    id: 'tidy-files',
    title: 'Sort a messy shared folder',
    tier: 'beginner',
    minutes: 20,
    skills: ['linux', 'shell'],
    ticket: {
      from: 'Finance operations',
      ask: 'Everything lands in /srv/dropbox. Move every invoice (INV-*.csv, also the one in the old folder) to /srv/finance/invoices/2026-12. Delete the .tmp files. Do not touch the contracts.',
      why: 'The month-end job reads that folder tonight. An invoice in the wrong place is an invoice that nobody pays.',
    },
    learn: [
      ['cd FOLDER', 'moves you into a folder'],
      ['find . -name "*.tmp"', 'lists matching files here and in every folder below'],
      ['mkdir -p PATH', 'creates a folder and any missing folders above it'],
      ['mv FILE FOLDER/', 'moves a file. Nothing is left behind.'],
      ['rm FILE', 'deletes a file. There is no recycle bin.'],
    ],
    setup(m) {
      const own = { owner: 'ops', group: 'ops' };
      m.mkdirp('/srv/dropbox', own);
      m.mkdirp('/srv/dropbox/old', own);
      m.mkdirp('/srv/finance', own);
      for (const [f, t] of [['INV-1041.csv', 'acme,1200.00\n'], ['INV-1042.csv', 'globex,310.50\n'], ['old/INV-1038.csv', 'initech,88.00\n'], ['contract-acme.pdf', '(signed contract)\n'], ['contract-tmp-notes.txt', 'Call Acme about clause 4.\n'], ['upload-71.tmp', 'partial\n'], ['old/upload-12.tmp', 'partial\n']] as const) m.write(`/srv/dropbox/${f}`, t, own);
    },
    checks: [
      { text: 'All three invoices are in /srv/finance/invoices/2026-12', test: (m) => ['INV-1038.csv', 'INV-1041.csv', 'INV-1042.csv'].every((f) => m.read(`/srv/finance/invoices/2026-12/${f}`).includes(',')) },
      { text: 'No invoice is left in the shared folder', test: (m) => ![...kids(m, '/srv/dropbox'), ...kids(m, '/srv/dropbox/old')].some((f) => f.startsWith('INV')) },
      { text: 'The .tmp files are gone', test: (m) => ![...kids(m, '/srv/dropbox'), ...kids(m, '/srv/dropbox/old')].some((f) => f.endsWith('.tmp')) },
      { text: 'Both contract files are still there', test: (m) => !!m.get('/srv/dropbox/contract-acme.pdf') && !!m.get('/srv/dropbox/contract-tmp-notes.txt') },
    ],
    hints: [
      'Go to the folder with cd /srv/dropbox, then list everything with find . -type f.',
      'The star matches any text. INV-*.csv matches every invoice in this folder, and old/INV-*.csv matches the older ones.',
      'Look before you delete: run find . -name "*.tmp" first. When the list is right, remove exactly those files.',
    ],
    solution: ['cd /srv/dropbox', 'find . -type f', 'mkdir -p /srv/finance/invoices/2026-12', 'mv INV-*.csv old/INV-*.csv /srv/finance/invoices/2026-12/', 'find . -name "*.tmp"', 'rm upload-71.tmp old/upload-12.tmp', 'ls -l /srv/finance/invoices/2026-12'],
    lesson: 'List first, then change. The same pattern that shows you the files will also move or delete them, so check it while it is harmless.',
    real: 'A broad pattern would have removed contract-tmp-notes.txt too. On real servers, people lose data to a pattern that matched a little more than they expected.',
    interview: [
      { q: 'How do you delete files by pattern safely?', a: 'Run find with the pattern and read the list first. Then add the delete to the same command, or pass the exact names to rm.' },
      { q: 'What does mkdir -p do?', a: 'It creates missing parent folders and does not fail if the folder exists, so a script can run it again safely.' },
      { q: 'You deleted the wrong file on a server. What now?', a: 'Stop writing to that disk, tell the team, and restore from backup or snapshot. Linux has no recycle bin on the command line.' },
    ],
    sources: [man('find', 1), man('mv', 1), man('rm', 1)],
  },
  {
    id: 'compare-configs',
    title: 'Find why it only fails in production',
    tier: 'beginner',
    minutes: 20,
    skills: ['linux', 'shell', 'incident'],
    ticket: {
      from: 'Support lead',
      ask: 'mail-api sends email in staging but fails in production. The working staging file is /srv/staging/mail.conf. Compare it with /etc/mail/mail.conf, save the old file as /etc/mail/mail.conf.bak, and fix only the line that is wrong.',
      why: 'Customers get no password reset emails. Some settings must differ between staging and production, so copying the whole file would cause a new problem.',
    },
    learn: [
      ['diff FILE1 FILE2', 'shows only the lines that differ. < is the first file and > is the second.'],
      ['sudo cp FILE FILE.bak', 'keeps the old version before you change it'],
      ["sudo sed -i 's/OLD/NEW/' FILE", 'replaces text inside a file'],
      ['sudo systemctl restart NAME', 'starts the service again with the new configuration'],
    ],
    setup(m) {
      app(m, 'mail', 985, '/opt/mail/mail-api');
      const conf = (e: string, level: string, port: number) => `# mail-api\nenvironment = ${e}\nlog_level = ${level}\nsmtp_host = smtp.internal.example\nsmtp_port = ${port}\nsender = no-reply@company.example\nretries = 3\n`;
      m.write('/srv/staging/mail.conf', conf('staging', 'debug', 587));
      m.write('/etc/mail/mail.conf', conf('production', 'warning', 578));
      m.programs['/opt/mail/mail-api'] = (x) => {
        const port = /smtp_port = (\d+)/.exec(x.read('/etc/mail/mail.conf'))?.[1];
        return port === '587' ? { logs: ['connected to smtp.internal.example:587', 'listening on :8025'], listen: { port: 8025, handle: health } } : { fail: [`cannot reach smtp.internal.example:${port}: connection timed out`] };
      };
      m.install('mail-api', unit('Mail API', '/opt/mail/mail-api', 'mail'), { start: true });
    },
    checks: [
      { text: 'mail-api is running', test: (m) => active(m, 'mail-api') },
      { text: 'Production keeps its own environment and log level', test: (m) => /environment = production/.test(m.read('/etc/mail/mail.conf')) && /log_level = warning/.test(m.read('/etc/mail/mail.conf')) },
      { text: 'mail.conf.bak holds the old file', test: (m) => /smtp_port = 578/.test(m.read('/etc/mail/mail.conf.bak')) && /environment = production/.test(m.read('/etc/mail/mail.conf.bak')) },
    ],
    hints: [
      'Run diff /srv/staging/mail.conf /etc/mail/mail.conf. Three lines differ. Two of them should.',
      'The log from systemctl status mail-api names the setting that fails.',
      'Two digits are swapped in smtp_port. Copy the file to mail.conf.bak first, then change 578 to 587 and restart.',
    ],
    solution: ['systemctl status mail-api', 'diff /srv/staging/mail.conf /etc/mail/mail.conf', 'sudo cp /etc/mail/mail.conf /etc/mail/mail.conf.bak', "sudo sed -i 's/smtp_port = 578/smtp_port = 587/' /etc/mail/mail.conf", 'sudo systemctl restart mail-api', 'systemctl status mail-api'],
    lesson: 'When one place works and another does not, compare them. Then ask of each difference whether it is meant to be there.',
    real: 'Keep both files in Git and create them from one template, so only the values that must differ can differ.',
    interview: [
      { q: 'It works in staging but not in production. How do you start?', a: 'Compare versions, configuration, network access, permissions and data. Change one thing at a time and test after each change.' },
      { q: 'Why not copy the staging file over the production one?', a: 'It would bring staging settings with it, such as debug logs or test addresses, and cause a second problem.' },
      { q: 'What do < and > mean in diff?', a: 'Lines with < exist only in the first file. Lines with > exist only in the second file.' },
    ],
    sources: [man('diff', 1), man('cp', 1), man('sed', 1)],
  },
  {
    id: 'git-first-change',
    title: 'Make your first change with Git',
    tier: 'beginner',
    minutes: 25,
    skills: ['git', 'linux'],
    ticket: {
      from: 'Web team',
      ask: 'The status page in /home/ops/status-page shows the wrong address. Create a branch called fix-support-email, change the address in contact.txt to help@company.example, and commit it with a clear message. Do not change main.',
      why: 'Every change to our systems goes through a branch and a review. Nobody edits main directly.',
    },
    learn: [
      ['git status', 'shows your branch and what you changed'],
      ['git switch -c NAME', 'creates a branch and moves you onto it'],
      ['nano FILE', 'opens a file so that you can change it'],
      ['git diff', 'shows your changes line by line'],
      ['git add FILE', 'picks what goes into the next commit'],
      ['git commit -m "MESSAGE"', 'saves the picked changes with a reason'],
      ['git log --oneline', 'lists the saved changes, newest first'],
    ],
    setup(m) {
      seedRepo(m, '/home/ops/status-page', 'ops', [
        { msg: 'Add status page', author: 'Mara Cruz <mara@company.example>', daysAgo: 40, files: { 'index.html': '<h1>All systems working</h1>\n', 'contact.txt': 'Support\nsupport@old-company.example\nOpen Monday to Friday\n' } },
        { msg: 'Show the time of the last check', author: 'Jon Bell <jon@company.example>', daysAgo: 12, files: { 'index.html': '<h1>All systems working</h1>\n<p>Last check: 09:00</p>\n' } },
      ]);
    },
    checks: [
      { text: 'The branch fix-support-email has the new address in a commit', test: (m) => { const r = m.repos.get('/home/ops/status-page')!; return /^help@company\.example$/m.test(r.commits.get(r.branches['fix-support-email'] ?? '')?.tree['contact.txt'] ?? ''); } },
      { text: 'The rest of contact.txt is unchanged', test: (m) => { const r = m.repos.get('/home/ops/status-page')!; return (r.commits.get(r.branches['fix-support-email'] ?? '')?.tree['contact.txt'] ?? '') === 'Support\nhelp@company.example\nOpen Monday to Friday\n'; } },
      { text: 'main still has the old version', test: (m) => { const r = m.repos.get('/home/ops/status-page')!; return !!r.branches['fix-support-email'] && r.branches['main'] === r.remote!['main']; } },
      { text: 'The commit message says what changed', test: (m) => { const r = m.repos.get('/home/ops/status-page')!; const h = r.branches['fix-support-email']; return !!h && h !== r.branches['main'] && (r.commits.get(h)?.msg.length ?? 0) >= 12; } },
    ],
    hints: [
      'Go into the folder first: cd ~/status-page. Then git status tells you where you are.',
      'Create the branch before you edit: git switch -c fix-support-email.',
      'Edit with nano contact.txt, read your change with git diff, then use git add contact.txt and git commit -m "...".',
    ],
    solution: ['cd ~/status-page', 'git status', 'git switch -c fix-support-email', "sed -i 's/support@old-company.example/help@company.example/' contact.txt", 'git diff', 'git add contact.txt', 'git commit -m "Correct the support email address"', 'git log --oneline'],
    lesson: 'A branch is a safe place to change things. main stays as it was until somebody has read your change.',
    real: 'Next you would run git push and open a pull request. A colleague reviews it and an automatic pipeline tests it before it reaches main.',
    interview: [
      { q: 'What is the difference between git add and git commit?', a: 'git add picks the changes for the next commit. git commit saves the picked changes to the history with a message.' },
      { q: 'Why use a branch for a one-line change?', a: 'So the change can be reviewed and tested before it reaches the version that everybody uses.' },
      { q: 'What makes a good commit message?', a: 'A short first line that says what changes, and a reason when the reason is not obvious.' },
    ],
    sources: [gitDoc('switch'), gitDoc('add'), gitDoc('commit')],
  },
  {
    id: 'proxy-502',
    title: 'Find the cause of a 502 error',
    tier: 'intermediate',
    minutes: 30,
    skills: ['linux', 'networking', 'incident'],
    ticket: {
      from: 'On-call alert',
      ask: 'http://localhost/ returns 502 Bad Gateway since a configuration change. Fix it without stopping nginx. The same nginx serves /status for the monitoring team, and that must stay online.',
      why: 'The shop is down. A restart of nginx would also drop every open connection to the other site.',
    },
    learn: [
      ['curl -i http://localhost/', 'shows the status code and who answered'],
      ['sudo ss -tlnp', 'shows which program listens on which port'],
      ['cat /etc/nginx/conf.d/shop.conf', 'shows where nginx sends each request'],
      ['sudo nginx -t', 'checks the nginx files for mistakes before you use them'],
      ['sudo systemctl reload nginx', 'applies new settings without stopping'],
    ],
    setup(m) {
      app(m, 'shop', 984, '/opt/shop/shop-api');
      app(m, 'monitor', 983, '/opt/monitor/status-api');
      m.write('/usr/sbin/nginx', '(program)\n', { mode: 0o755 });
      m.write('/etc/nginx/conf.d/shop.conf', 'server {\n    listen 80;\n\n    location / {\n        proxy_pass http://127.0.0.1:3001;\n    }\n\n    location /status {\n        proxy_pass http://127.0.0.1:9200;\n    }\n}\n');
      m.programs['/opt/shop/shop-api'] = () => ({ logs: ['listening on 127.0.0.1:3000'], listen: { port: 3000, addr: '127.0.0.1', handle: (p) => ({ status: 200, body: `{"shop":"open","path":"${p}"}\n` }) } });
      m.programs['/opt/monitor/status-api'] = () => ({ logs: ['listening on 127.0.0.1:9200'], listen: { port: 9200, addr: '127.0.0.1', handle: () => ({ status: 200, body: '{"status":"ok"}\n' }) } });
      const load = (x: Machine) => {
        const { error, routes } = nginxConfig(x);
        if (!error) x.vars['nginx'] = JSON.stringify(routes);
        return error;
      };
      m.programs['/usr/sbin/nginx'] = (x) => {
        const error = load(x);
        if (error) return { fail: [`nginx: [emerg] ${error}`] };
        return {
          listen: {
            port: 80,
            handle: (p) => {
              const routes = JSON.parse(x.vars['nginx'] ?? '[]') as { path: string; port: number }[];
              const to = routes.filter((r) => p.startsWith(r.path)).sort((a, b) => b.path.length - a.path.length)[0];
              if (!to) return { status: 404, body: '<h1>404 Not Found</h1>\n' };
              const r = x.http('127.0.0.1', to.port, p);
              if (typeof r !== 'string') return r;
              x.log('nginx', 'nginx', 0, `connect() failed (111: Connection refused) while connecting to upstream, upstream: "http://127.0.0.1:${to.port}${p}"`, true);
              return { status: 502, body: '<h1>502 Bad Gateway</h1>\n<hr>nginx\n' };
            },
          },
        };
      };
      m.reloads['nginx'] = load;
      m.install('shop-api', unit('Shop API', '/opt/shop/shop-api', 'shop'), { start: true });
      m.install('status-api', unit('Status API', '/opt/monitor/status-api', 'monitor'), { start: true });
      m.install('nginx', unit('nginx web server', '/usr/sbin/nginx', 'root'), { start: true });
      m.vars['nginxPid'] = String(m.services.get('nginx')!.pid);
    },
    checks: [
      { text: 'The shop answers 200 through nginx', test: (m) => get(m, 80, '/') === 200 },
      { text: '/status still works', test: (m) => get(m, 80, '/status') === 200 },
      { text: 'nginx was never stopped', test: (m) => active(m, 'nginx') && String(m.services.get('nginx')!.pid) === m.vars['nginxPid'] },
      { text: 'The nginx files are valid', test: (m) => !nginxConfig(m).error },
    ],
    hints: [
      'A 502 comes from the proxy, not from the shop. It means that nginx could not reach the program behind it. Check the address it tries: journalctl -u nginx.',
      'Compare the port in shop.conf with the port that shop-api really uses in sudo ss -tlnp.',
      'Change 3001 to 3000, run sudo nginx -t, then sudo systemctl reload nginx. Do not use restart.',
    ],
    solution: ['curl -i http://localhost/', 'journalctl -u nginx -n 3', 'sudo ss -tlnp', 'cat /etc/nginx/conf.d/shop.conf', "sudo sed -i 's/:3001/:3000/' /etc/nginx/conf.d/shop.conf", 'sudo nginx -t', 'sudo systemctl reload nginx', 'curl -i http://localhost/', 'curl -i http://localhost/status'],
    lesson: 'Follow the request one step at a time: browser, proxy, application. A 502 tells you the proxy is fine and the step behind it is not.',
    real: 'Cloud load balancers fail in the same way. When they show 502 or an unhealthy backend, check the port, the health check path and the firewall.',
    interview: [
      { q: 'What is the difference between 502, 503 and 504?', a: '502: the proxy got no valid answer from the program behind it. 503: the service cannot take requests now. 504: the program behind the proxy took too long.' },
      { q: 'Why reload nginx and not restart it?', a: 'A reload starts new workers with the new settings and lets the old ones finish their requests. A restart cuts every open connection.' },
      { q: 'What does nginx -t protect you from?', a: 'A typing mistake that would stop nginx from starting. Always run it before a reload.' },
    ],
    sources: [{ title: 'nginx: command-line parameters', url: 'https://nginx.org/en/docs/switches.html' }, { title: 'nginx: controlling nginx', url: 'https://nginx.org/en/docs/control.html' }, { title: 'nginx: proxy module', url: 'https://nginx.org/en/docs/http/ngx_http_proxy_module.html' }],
  },
  {
    id: 'stuck-job',
    title: 'Stop a job that refuses to die',
    tier: 'intermediate',
    minutes: 25,
    skills: ['linux', 'incident'],
    ticket: {
      from: 'Data team',
      ask: 'report-sync will not start because an older copy hangs. Stop the old copy, remove its leftover lock file, and start the service. Do not touch ledger-db, which runs under the same account.',
      why: 'The morning reports are late. ledger-db holds the accounts, so killing every process of that user would be a disaster.',
    },
    learn: [
      ['pgrep -af WORD', 'finds processes by name and shows the full command'],
      ['ps -f -p PID', 'shows who started a process and when'],
      ['sudo kill PID', 'asks it to stop. Always try this first.'],
      ['sudo kill -9 PID', 'ends it at once when asking did not work'],
      ['journalctl -u NAME -n 5', 'shows the last five log lines of a service'],
    ],
    setup(m) {
      app(m, 'reports', 992, '/opt/reports/report-sync');
      m.write('/opt/reports/ledger-db', '(program)\n', { mode: 0o755 });
      m.programs['/opt/reports/ledger-db'] = () => ({ logs: ['ready for connections'] });
      m.install('ledger-db', unit('Ledger database', '/opt/reports/ledger-db', 'reports'), { start: true });
      m.vars['db'] = String(m.services.get('ledger-db')!.pid);
      m.now -= 9 * 36e5;
      const old = m.proc('reports', '/opt/reports/report-sync --batch nightly');
      m.now += 9 * 36e5;
      old.ignoresTerm = true;
      m.vars['old'] = String(old.pid);
      m.write('/run/report-sync.lock', `${old.pid}\n`, { owner: 'reports', group: 'reports' });
      m.programs['/opt/reports/report-sync'] = (x) => (x.get('/run/report-sync.lock') ? { fail: [`lock file /run/report-sync.lock exists (pid ${x.read('/run/report-sync.lock').trim()}), refusing to start`] } : { logs: ['sync started'] });
      m.install('report-sync', unit('Report sync', '/opt/reports/report-sync', 'reports'), { start: true });
    },
    checks: [
      { text: 'The old copy is gone', test: (m) => !m.procs.some((p) => String(p.pid) === m.vars['old']) },
      { text: 'report-sync runs as a service', test: (m) => active(m, 'report-sync') },
      { text: 'ledger-db was never interrupted', test: (m) => active(m, 'ledger-db') && String(m.services.get('ledger-db')!.pid) === m.vars['db'] },
    ],
    hints: [
      'The log of report-sync names the lock file and the number of the process that made it.',
      'Check that number with ps -f -p. If it is still there after sudo kill, it ignores the request. Then use sudo kill -9.',
      'kill -9 gives a program no chance to clean up, so the lock file stays. Remove it yourself with sudo rm, then start the service.',
    ],
    solution: ['journalctl -u report-sync -n 5', 'pgrep -af report-sync', 'ps -f -p $(cat /run/report-sync.lock)', 'sudo kill $(cat /run/report-sync.lock)', 'pgrep -af report-sync', 'sudo kill -9 $(cat /run/report-sync.lock)', 'sudo rm /run/report-sync.lock', 'sudo systemctl start report-sync', 'systemctl status report-sync'],
    lesson: 'Ask first with kill, force second with kill -9, then clean up what the program could not. Always confirm the process before you stop it.',
    real: 'A lock file made by hand goes stale. Let systemd run the job instead, because it never starts a second copy of the same service.',
    interview: [
      { q: 'A process ignores kill. What do you do?', a: 'Check what it waits for, give it time, then use kill -9. Afterwards check for lock files and half-written data.' },
      { q: 'Why not start with kill -9?', a: 'The program cannot finish writes, close connections or remove its lock files. That can damage data.' },
      { q: 'What is a stale lock file?', a: 'A file that says a program is running although it is not. It stops the next start until somebody confirms and removes it.' },
    ],
    sources: [man('kill', 1), man('pgrep', 1), man('signal', 7)],
  },
  {
    id: 'git-undo-release',
    title: 'Undo one bad change without losing the rest',
    tier: 'intermediate',
    minutes: 25,
    skills: ['git', 'incident', 'cicd'],
    ticket: {
      from: 'Payments team',
      ask: 'Payments fail since a change in /srv/shop-config. Find the commit that changed payments.conf and undo only that one. Keep the banner that came later. Then restart checkout, which reads this folder.',
      why: 'Nobody can pay. Marketing paid for the banner, so going back to last week is not an option.',
    },
    learn: [
      ['git log --oneline', 'lists commits, newest first'],
      ['git show HASH', 'shows exactly what one commit changed'],
      ['git revert --no-edit HASH', 'adds a new commit that does the opposite of an old one'],
      ['git push', 'sends your commits to the shared repository'],
      ['sudo systemctl restart checkout', 'makes the service read the folder again'],
    ],
    setup(m) {
      app(m, 'checkout', 982, '/opt/checkout/checkout');
      seedRepo(m, '/srv/shop-config', 'ops', [
        { msg: 'Add shop configuration', author: 'Mara Cruz <mara@company.example>', daysAgo: 60, files: { 'payments.conf': 'gateway=pay.internal.example\ntimeout_seconds=10\n', 'banner.conf': 'text=\n' } },
        { msg: 'Raise the payment timeout to 30 seconds', author: 'Jon Bell <jon@company.example>', daysAgo: 20, files: { 'payments.conf': 'gateway=pay.internal.example\ntimeout_seconds=30\n' } },
        { msg: 'Move payments to the new gateway', author: 'Jon Bell <jon@company.example>', daysAgo: 1, files: { 'payments.conf': 'gateway=pay-v2.internal.example\ntimeout_seconds=30\n' } },
        { msg: 'Announce the holiday sale', author: 'Lea Santos <lea@company.example>', daysAgo: 0.2, files: { 'banner.conf': 'text=Holiday sale until 24 December\n' } },
      ]);
      const r = m.repos.get('/srv/shop-config')!;
      m.vars['before'] = JSON.stringify([...r.commits.keys()]);
      m.programs['/opt/checkout/checkout'] = (x) => {
        const conf = x.read('/srv/shop-config/payments.conf');
        const good = conf.includes('gateway=pay.internal.example');
        return { logs: [good ? 'payment gateway connected' : 'payment gateway pay-v2.internal.example: certificate not trusted'], listen: { port: 8080, handle: () => (good ? { status: 200, body: '{"payments":"ok"}\n' } : { status: 503, body: '{"payments":"gateway unavailable"}\n' }) } };
      };
      m.install('checkout', unit('Checkout', '/opt/checkout/checkout', 'checkout'), { start: true });
    },
    checks: [
      { text: 'payments.conf uses the old gateway and keeps the 30 second timeout', test: (m) => m.read('/srv/shop-config/payments.conf') === 'gateway=pay.internal.example\ntimeout_seconds=30\n' },
      { text: 'The holiday banner is still there', test: (m) => /Holiday sale/.test(headTree(m.repos.get('/srv/shop-config')!)['banner.conf'] ?? '') },
      { text: 'The undo is a new commit, and no history was removed', test: (m) => { const r = m.repos.get('/srv/shop-config')!; const h = history(r).map((c) => c.hash); const old = JSON.parse(m.vars['before']!) as string[]; return h.length > old.length && old.every((x) => h.includes(x)) && clean(m, '/srv/shop-config'); } },
      { text: 'The shared repository has the fix', test: (m) => { const r = m.repos.get('/srv/shop-config')!; return r.commits.get(r.remote!['main']!)!.tree['payments.conf']!.includes('gateway=pay.internal.example'); } },
      { text: 'Payments answer 200', test: (m) => get(m, 8080, '/health') === 200 },
    ],
    hints: [
      'Go to /srv/shop-config and run git log --oneline. Which message is about payments?',
      'Confirm it with git show and the first seven characters of that commit.',
      'git revert --no-edit HASH makes the opposite change. Then git push, and restart checkout.',
    ],
    solution: ['curl -i http://localhost:8080/health', 'cd /srv/shop-config', 'git log --oneline', 'git show HEAD~1', 'git revert --no-edit HEAD~1', 'git log --oneline', 'git push', 'sudo systemctl restart checkout', 'curl -i http://localhost:8080/health'],
    lesson: 'git revert undoes one change by adding its opposite. The history stays complete, so everybody can see what happened.',
    real: 'In most teams the pipeline deploys after the push, so nobody restarts by hand. Speed matters here: undo first, then find out why the new gateway failed.',
    interview: [
      { q: 'What is the difference between git revert and git reset?', a: 'revert adds a new commit that undoes an old one. reset moves the branch back and drops commits. On a shared branch, use revert.' },
      { q: 'A release breaks production. What is your first move?', a: 'Go back to the last version that worked. Find the cause after users can work again.' },
      { q: 'How do you find which change broke something?', a: 'Compare the time of the first error with the history, read the likely commits with git show, or use git bisect to test the middle of the range.' },
    ],
    sources: [gitDoc('revert'), gitDoc('log'), gitDoc('show')],
  },
  {
    id: 'restore-backup',
    title: 'Restore a damaged database and prove it',
    tier: 'advanced',
    minutes: 40,
    skills: ['linux', 'recovery', 'databases', 'incident'],
    ticket: {
      from: 'On-call page',
      ask: 'ledger cannot open /var/lib/ledger/ledger.db. Restore the newest good backup from /var/backups/ledger. First save the damaged file as /var/backups/ledger/damaged.db. The restored file must belong to ledger and nobody else may read it.',
      why: 'One of the backups may be damaged too. Restoring a bad copy would cost us another hour and some trust.',
    },
    learn: [
      ['ls -l /var/backups/ledger', 'shows the age and size of each backup'],
      ['sha256sum -c SHA256SUMS', 'compares each file with the fingerprint taken when it was made'],
      ['sudo systemctl stop NAME', 'stops writes before you replace data'],
      ['sudo cp FILE TARGET', 'copies the backup into place'],
      ['sudo chown ledger:ledger FILE', 'gives the file back to its service account'],
      ['sudo chmod 600 FILE', 'lets only the owner read and write'],
    ],
    setup(m) {
      app(m, 'ledger', 981, '/opt/ledger/ledger');
      const copy = (day: number, rows: number) => `LEDGER-DB v3\nlast_entry=2026-12-${day}\nrows=${rows}\nEND\n`;
      m.vars['good'] = copy(15, 48211);
      m.mkdirp('/var/backups/ledger', { owner: 'root', group: 'root' });
      const full16 = copy(16, 48307);
      const now = m.now;
      const sums: string[] = [];
      for (const [d, text, saved] of [[14, copy(14, 48102), ''], [15, copy(15, 48211), ''], [16, full16, full16.slice(0, 28)]] as const) {
        m.now = Date.UTC(2026, 11, d, 1, 0, 4);
        m.write(`/var/backups/ledger/ledger-2026-12-${d}.db`, saved || text);
        sums.push(`${sha256(text)}  ledger-2026-12-${d}.db`);
      }
      m.write('/var/backups/ledger/SHA256SUMS', sums.join('\n') + '\n');
      m.now = now;
      m.write('/var/lib/ledger/ledger.db', 'LEDGER-DB v3\nlast_en\u0000\u0000??\n', { owner: 'ledger', group: 'ledger', mode: 0o600 });
      m.programs['/opt/ledger/ledger'] = (x) => {
        if (!x.canRead('ledger', '/var/lib/ledger/ledger.db')) return { fail: ['cannot open /var/lib/ledger/ledger.db: Permission denied'] };
        const t = x.read('/var/lib/ledger/ledger.db');
        return /^LEDGER-DB v3\n[\s\S]*END\n$/.test(t) ? { logs: [`opened database, ${/rows=(\d+)/.exec(t)![1]} rows`], listen: { port: 8090, handle: health } } : { fail: ['/var/lib/ledger/ledger.db: file is damaged, end marker missing'] };
      };
      m.install('ledger', unit('Ledger', '/opt/ledger/ledger', 'ledger'), { start: true });
    },
    checks: [
      { text: 'ledger runs with the newest good backup', test: (m) => active(m, 'ledger') && m.read('/var/lib/ledger/ledger.db') === m.vars['good'] },
      { text: 'The file belongs to ledger and nobody else can read it', test: (m) => { const n = m.get('/var/lib/ledger/ledger.db'); return n?.owner === 'ledger' && (n.mode & 0o077) === 0 && m.read('/var/lib/ledger/ledger.db') === m.vars['good']; } },
      { text: 'The damaged file is kept for the investigation', test: (m) => m.read('/var/backups/ledger/damaged.db').includes('\u0000') },
      { text: 'All three backups are still there', test: (m) => [14, 15, 16].every((d) => !!m.get(`/var/backups/ledger/ledger-2026-12-${d}.db`)) },
    ],
    hints: [
      'Newest does not mean good. Go to /var/backups/ledger and run sha256sum -c SHA256SUMS.',
      'The backup of 16 December fails the check, so the one of 15 December is the newest good copy.',
      'Stop ledger, copy the damaged file away, copy the backup into place, then set the owner and mode. A file copied with sudo can end up with the wrong owner.',
    ],
    solution: ['journalctl -u ledger -n 4', 'cd /var/backups/ledger', 'ls -l', 'sha256sum -c SHA256SUMS', 'sudo systemctl stop ledger', 'sudo cp /var/lib/ledger/ledger.db damaged.db', 'sudo cp ledger-2026-12-15.db /var/lib/ledger/ledger.db', 'sudo chown ledger:ledger /var/lib/ledger/ledger.db', 'sudo chmod 600 /var/lib/ledger/ledger.db', 'sudo systemctl start ledger', 'journalctl -u ledger -n 2', 'curl http://localhost:8090/health'],
    lesson: 'A backup is only useful once a restore has worked. Check the copy, keep the damaged data, then prove that the service reads the result.',
    real: 'You also lost the entries made after the backup of 15 December. Say so in your update. That gap is the recovery point, and the business decides how large it may be.',
    interview: [
      { q: 'What are RPO and RTO?', a: 'RPO is how much data you may lose, measured in time. RTO is how long the service may be down.' },
      { q: 'How do you know that a backup works?', a: 'Restore it regularly in a separate place, check the content, and measure how long it takes.' },
      { q: 'Why keep the damaged file?', a: 'It may hold entries that are newer than the backup, and it helps to find the cause.' },
    ],
    sources: [man('sha256sum', 1), man('cp', 1), man('chown', 1)],
  },
  {
    id: 'leaked-key',
    title: 'Clean up after a leaked key',
    tier: 'advanced',
    minutes: 35,
    skills: ['git', 'secrets', 'incident'],
    ticket: {
      from: 'Security team',
      ask: 'An API key sits in /srv/mailer/.env, and that file is in Git. Create a new random key of at least 32 characters in /etc/mailer/api.key that only root and the mailer group can read. Restart mailer so it uses the new key. Then stop tracking .env and make Git ignore it.',
      why: 'Everyone who ever cloned the repository has the old key. Deleting the file does not take it back.',
    },
    learn: [
      ['git log --oneline -- .env', 'shows the commits that touched one file'],
      ['openssl rand -hex 24', 'prints a random key of 48 characters'],
      ['command | sudo tee FILE > /dev/null', 'writes to a protected file without showing the text'],
      ['sudo chmod 640 FILE', 'owner writes, group reads, others get nothing'],
      ['git rm --cached .env', 'stops tracking a file but keeps it on disk'],
      ['echo ".env" >> .gitignore', 'tells Git to ignore that file from now on'],
    ],
    setup(m) {
      app(m, 'mailer', 980, '/opt/mailer/mailer');
      m.addUser('intern', 1002);
      seedRepo(m, '/srv/mailer', 'ops', [
        { msg: 'Add mailer', author: 'Jon Bell <jon@company.example>', daysAgo: 30, files: { 'app.py': 'print("mailer")\n', 'README.md': '# Mailer\n' } },
        { msg: 'Make local setup easier', author: 'Jon Bell <jon@company.example>', daysAgo: 9, files: { '.env': `API_KEY=${LEAKED}\n` } },
        { msg: 'Describe the retry rules', author: 'Lea Santos <lea@company.example>', daysAgo: 2, files: { 'README.md': '# Mailer\n\nRetries three times.\n' } },
      ]);
      m.mkdirp('/etc/mailer');
      m.write('/etc/mailer/api.key', LEAKED + '\n', { mode: 0o644 });
      m.programs['/opt/mailer/mailer'] = (x) => {
        if (!x.canRead('mailer', '/etc/mailer/api.key')) return { fail: ['cannot read /etc/mailer/api.key: Permission denied'] };
        x.vars['key'] = x.read('/etc/mailer/api.key').trim();
        return { logs: [`API key loaded, ${x.vars['key'].length} characters`] };
      };
      m.install('mailer', unit('Mailer', '/opt/mailer/mailer', 'mailer'), { start: true });
    },
    checks: [
      { text: 'mailer runs with a new random key', test: (m) => active(m, 'mailer') && !!m.vars['key'] && /^[\w+/=-]{32,}$/.test(m.vars['key']) && m.vars['key'] === m.read('/etc/mailer/api.key').trim() },
      { text: 'Other accounts cannot read the key', test: (m) => !!m.get('/etc/mailer/api.key') && !m.canRead('intern', '/etc/mailer/api.key') && m.canRead('mailer', '/etc/mailer/api.key') },
      { text: 'The latest commit no longer contains .env', test: (m) => !('.env' in headTree(m.repos.get('/srv/mailer')!)) },
      { text: 'A committed .gitignore covers .env', test: (m) => /^\/?\.env$/m.test(headTree(m.repos.get('/srv/mailer')!)['.gitignore'] ?? '') },
      { text: 'The new key is not in Git', test: (m) => { const k = m.vars['key']; return !!k && k !== LEAKED && ![...m.repos.get('/srv/mailer')!.commits.values()].some((c) => Object.values(c.tree).some((t) => t.includes(k))); } },
    ],
    hints: [
      'Replace the key first. Until you do, the leaked one still works.',
      'openssl rand -hex 24 | sudo tee /etc/mailer/api.key > /dev/null writes the key without showing it. Then use chown root:mailer and chmod 640.',
      'In /srv/mailer: git rm --cached .env, add .env to .gitignore, git add .gitignore, then commit.',
    ],
    solution: ['cd /srv/mailer', 'git log --oneline -- .env', 'openssl rand -hex 24 | sudo tee /etc/mailer/api.key > /dev/null', 'sudo chown root:mailer /etc/mailer/api.key', 'sudo chmod 640 /etc/mailer/api.key', 'sudo systemctl restart mailer', 'journalctl -u mailer -n 2', 'git rm --cached .env', 'echo ".env" >> .gitignore', 'git add .gitignore', 'git commit -m "Stop tracking .env and ignore it"', 'git status'],
    lesson: 'Treat a leaked key as used. Replace it first, then clean the repository. The old key stays in the history, so it must stop working.',
    real: 'With a real provider you also cancel the old key in its console and read the access logs since the leak. Better still, use a managed identity, so there is no key to leak.',
    interview: [
      { q: 'A secret was pushed to Git. What do you do first?', a: 'Cancel and replace it. Then check the logs for misuse, remove it from the code, and add a scan that blocks the next one.' },
      { q: 'Is deleting the file in a new commit enough?', a: 'No. Every older commit and every clone still has it. Only replacing the secret makes the copy worthless.' },
      { q: 'Where should an application get its secrets?', a: 'From a secret store such as Azure Key Vault, reached with a managed identity, or from a file that only the service can read.' },
    ],
    sources: [gitDoc('rm'), { title: 'gitignore documentation', url: 'https://git-scm.com/docs/gitignore' }, { title: 'openssl-rand manual', url: 'https://docs.openssl.org/3.0/man1/openssl-rand/' }],
  },
  {
    id: 'safe-deploy',
    title: 'Write a deployment that undoes itself',
    tier: 'advanced',
    minutes: 45,
    skills: ['linux', 'shell', 'cicd', 'automation'],
    ticket: {
      from: 'Release team',
      ask: 'Write /home/ops/deploy.sh. It takes a version, such as v43, points /opt/shop/current at /opt/shop/releases/v43 and restarts shop. If http://localhost:8080/health does not answer 200, it goes back to the version that ran before and exits with code 1.',
      why: 'Last week a bad release stayed online for 40 minutes because the person who could undo it was asleep.',
    },
    learn: [
      ['readlink /opt/shop/current', 'shows where a link points'],
      ['sudo ln -sfn TARGET LINK', 'points an existing link at a new place'],
      ['$1', 'the first word after the script name, here the version'],
      ['old=$(readlink LINK)', 'keeps the result of a command in a variable'],
      ['if curl -fs URL > /dev/null; then', 'is true only when the request succeeds'],
      ['exit 1', 'tells the pipeline that the release failed'],
    ],
    setup(m) {
      app(m, 'shop', 984);
      for (const v of ['v41', 'v42', 'v43']) {
        m.write(`/opt/shop/releases/${v}/shop`, '(program)\n', { mode: 0o755 });
        m.write(`/opt/shop/releases/${v}/VERSION`, v + '\n');
      }
      m.parent('/opt/shop/current')[0]!.kids.set('current', { t: 'l', to: '/opt/shop/releases/v41', mode: 0o777, owner: 'root', group: 'root', mtime: m.now });
      m.programs['/opt/shop/current/shop'] = (x) => {
        const v = x.read('/opt/shop/current/VERSION').trim();
        return { logs: [`shop ${v} listening on :8080`], listen: { port: 8080, handle: () => (v === 'v42' ? { status: 500, body: '{"error":"missing table"}\n' } : { status: 200, body: `{"version":"${v}"}\n` }) } };
      };
      m.install('shop', unit('Shop', '/opt/shop/current/shop', 'shop'), { start: true });
    },
    checks: [
      { text: 'deploy.sh exists and can be executed', test: (m) => ((m.get('/home/ops/deploy.sh')?.mode ?? 0) & 0o100) > 0 && m.read('/home/ops/deploy.sh').startsWith('#!') },
      { text: 'deploy.sh v43 puts v43 online and returns 0', test: (m) => trial(m, 'v41', 'v43', (code, live) => code === 0 && live === 'v43') },
      { text: 'deploy.sh v42 fails, goes back to v41 and returns 1', test: (m) => trial(m, 'v41', 'v42', (code, live) => code === 1 && live === 'v41') },
      { text: 'It goes back to whatever ran before, not always to v41', test: (m) => trial(m, 'v43', 'v42', (code, live) => code === 1 && live === 'v43') },
    ],
    hints: [
      'Save the old target before you change anything: old=$(readlink /opt/shop/current).',
      'Switch the link with sudo ln -sfn, restart shop, then test /health with curl -fs inside an if.',
      'In the else branch, point the link back at $old, restart again, and finish with exit 1.',
    ],
    solution: [
      'readlink /opt/shop/current',
      'ls /opt/shop/releases',
      "cat > ~/deploy.sh <<'EOF'\n#!/bin/bash\nnew=\"/opt/shop/releases/$1\"\nold=$(readlink /opt/shop/current)\nsudo ln -sfn \"$new\" /opt/shop/current\nsudo systemctl restart shop\nif curl -fs http://localhost:8080/health > /dev/null; then\n  echo \"$1 is online\"\nelse\n  echo \"$1 failed, going back to $old\"\n  sudo ln -sfn \"$old\" /opt/shop/current\n  sudo systemctl restart shop\n  exit 1\nfi\nEOF",
      'chmod +x ~/deploy.sh',
      '~/deploy.sh v42',
      'echo $?',
      '~/deploy.sh v43',
      'curl http://localhost:8080/health',
    ],
    lesson: 'A safe deployment has three parts: switch, test, go back. The way back has to be ready before you switch.',
    real: 'Platforms do this for you. Kubernetes has rollout undo, and Azure App Service swaps slots. The idea is the one you just wrote. Real scripts also retry the health check for a short time.',
    interview: [
      { q: 'How do you release without risk to users?', a: 'Release in small steps, check health automatically, send only part of the traffic at first, and keep the old version ready to switch back.' },
      { q: 'Why use a link to the current release?', a: 'The switch is one quick step and every old version stays on disk, so going back is just as quick.' },
      { q: 'What can a rollback not undo?', a: 'Changes to data. A database change must work with both the old and the new version, or you need a separate plan for it.' },
    ],
    sources: [man('ln', 1), man('readlink', 1), { title: 'Bash reference manual', url: 'https://www.gnu.org/software/bash/manual/bash.html' }],
  },
];

/** Run the learner's script from a known version, then put the server back as it was. */
function trial(m: Machine, from: string, to: string, good: (code: number, live: string) => boolean): boolean {
  if (!m.get('/home/ops/deploy.sh')) return false;
  const point = (target: string) => {
    m.parent('/opt/shop/current')[0]!.kids.set('current', { t: 'l', to: target, mode: 0o777, owner: 'root', group: 'root', mtime: m.now });
    m.stop('shop');
    m.start('shop');
  };
  const link = () => {
    const n = m.get('/opt/shop/current', false);
    return n?.t === 'l' ? n.to.replace(/\/$/, '') : '';
  };
  const before = link();
  const lines = m.journal.length;
  point(`/opt/shop/releases/${from}`);
  const { code } = new Shell(m).run(`/home/ops/deploy.sh ${to}`);
  const r = m.http('localhost', 8080, '/health');
  const live = link().split('/').pop() ?? '';
  const pass = good(code, live) && typeof r !== 'string' && r.body.includes(`"${live}"`);
  point(before || '/opt/shop/releases/v41');
  m.journal.length = lines;
  return pass;
}
