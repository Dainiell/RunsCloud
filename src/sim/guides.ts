/**
 * The guided way through every mission: a plain story, the hard words, and one small step at a time.
 * The tests run every step in order, so a command here always works and the last step always solves the mission.
 */
import type { Machine } from './machine';
import type { Shell } from './shell';
import { starterGuides } from './starter-missions';

type Test = (m: Machine, sh: Shell) => boolean;
/** Text for the editor: either a whole new file, or one change inside a file that exists. */
export type FileWork = { path: string; text: string } | { path: string; from: string; to: string };
export type Step = {
  /** What to do, as an instruction. */
  do: string;
  why: string;
  run: string;
  /** What to notice in the answer, and what it means. */
  see: string;
  /** The pieces of the command. */
  parts?: [piece: string, meaning: string][];
  /** True when the server is in the right state, however the learner got there. */
  ok?: Test;
  /** Other commands that answer the same question. */
  also?: RegExp;
  file?: FileWork;
};
export type Guide = { story: string; words: (keyof typeof words)[]; steps: Step[] };

export const words = {
  API: 'A program that other programs talk to. It has no screen of its own.',
  command: 'One line that you type to tell the server what to do.',
  backup: 'A copy of data, kept for the day the original is lost or damaged.',
  branch: 'Your own line of changes in Git. The main version does not change while you work.',
  checksum: 'A fingerprint of a file. If one character changes, the fingerprint changes too.',
  commit: 'One saved change in Git, with a message that says what changed.',
  configuration: 'A text file with the settings of a program. The program reads it when it starts.',
  deploy: 'To put a new version of a program online.',
  DNS: 'The phone book of the network. It turns a name into an address made of numbers.',
  'exit code': 'A number that every command leaves behind. 0 means it worked. Anything else means it failed.',
  folder: 'A place that holds files and other folders. Linux also calls it a directory.',
  group: 'A set of accounts that share the same access.',
  'health check': 'A web address that answers 200 when a program is well.',
  key: 'A secret that opens a door, like a very long password.',
  link: 'A name that points to another folder, like a shortcut.',
  'lock file': 'A small file that says "I am already running", so that a second copy does not start.',
  log: 'A diary that a program writes. Each line is one event with its time.',
  nginx: 'A web server. It receives requests from visitors and passes them to other programs.',
  path: 'Where a file is. /etc/app/app.conf means: folder etc, then folder app, then the file app.conf.',
  permissions: 'Who may read, change or run a file: the owner, the group, and everyone else.',
  pipe: 'The sign |. It sends the answer of one command into the next one.',
  pipeline: 'A robot that tests a new version and puts it online. It stops when a step fails.',
  port: 'A numbered door on a server. Each program listens at its own door.',
  process: 'A program that is running now. Each one has a number, called the PID.',
  production: 'The live system that real customers use.',
  release: 'A new version of a program that goes online.',
  repository: 'A folder whose whole history is kept by Git.',
  root: 'The administrator account. It may do anything.',
  script: 'A text file with commands that run one after the other.',
  service: 'A program that runs in the background all the time, such as a web shop.',
  SSH: 'The way to sign in to a server from far away.',
  staging: 'A practice copy of the live system, where changes are tested first.',
  'status code': 'The number a website answers with. 200 is good. 500 and above means the server failed.',
  sudo: 'A word you put in front of a command to run it as administrator.',
  timer: 'A clock inside Linux that starts a job at a set time.',
  'unit file': 'A text file that tells Linux how to run a service.',
  variable: 'A name that holds a value, such as $f for the current file.',
} as const;

const s = (doIt: string, why: string, run: string, see: string, more: Pick<Step, 'parts' | 'ok' | 'also' | 'file'> = {}): Step => ({ do: doIt, why, run, see, ...more });
const has = (path: string, rx: RegExp): Test => (m) => rx.test(m.read(path));
const running = (name: string): Test => (m) => m.services.get(name)?.state === 'active';
const inFolder = (path: string): Test => (_, sh) => sh.cwd === path;
const mode = (path: string, bits: number): Test => (m) => (m.get(path)?.mode ?? -1) === bits;
const group = (path: string, name: string): Test => (m) => m.get(path)?.group === name;
const root = { sudo: ['sudo', 'run this as administrator'] as [string, string] };

export const guides: Record<string, Guide> = {
  ...starterGuides,
  'first-login': {
    story: 'You get access to a server that nobody wrote anything down about. You look around, find three facts, and save them in a file called report.txt.',
    words: ['path', 'process', 'port', 'configuration'],
    steps: [
      s('Ask the server for its name', 'This is your first command. The text ops@web-01:~$ in front of the box is called the prompt. It means: you are the account ops, on this server.', 'hostname', 'The answer is web-01. That is the name of this server, and the first of your three facts.'),
      s('Save the name in your report', 'A command normally answers on the screen. With > the answer goes into a file instead.', 'hostname > ~/report.txt', 'Nothing appeared, and that is good. On Linux, no message usually means it worked. The name is now in report.txt.', { parts: [['hostname', 'asks for the name'], ['>', 'put the answer into a file'], ['~/report.txt', 'the file report.txt in your home folder. ~ means home.']], ok: has('/home/ops/report.txt', /web-01/) }),
      s('Find the billing program', 'You need to know which account runs it. This lists every running program and keeps only the line about billing.', 'ps aux | grep billing', 'The first word, svc-billing, is the account that runs the program. The end of the line shows where its settings are: /etc/billing/billing.conf.', { parts: [['ps aux', 'list every running program'], ['|', 'hand that list to the next command'], ['grep billing', 'keep only lines with the word billing']] }),
      s('Add the account to your report', 'Use two arrows this time. >> adds a line at the end. A single > would erase what you already saved.', 'echo "billing runs as svc-billing" >> ~/report.txt', 'No message again, so it worked. Your report has two lines now.', { parts: [['echo "..."', 'repeat this text'], ['>>', 'add it to the end of a file']], ok: has('/home/ops/report.txt', /svc-billing/) }),
      s('Read the billing settings', 'The port must be in the settings file that you found in step 3.', 'cat /etc/billing/billing.conf', 'Look for listen_port = 7443. That is the port, your third fact.', { parts: [['cat', 'show what is in a file'], ['/etc/billing/billing.conf', 'the file, with its full path']] }),
      s('Add the port to your report', 'grep can read a file by itself. It finds the line for you, and >> adds it to the report.', 'grep listen_port /etc/billing/billing.conf >> ~/report.txt', 'The line listen_port = 7443 is in your report. All three facts are saved.', { ok: has('/home/ops/report.txt', /7443/) }),
      s('Make a folder for the copy', 'The ticket also asks for a copy of the settings, in a folder called backup.', 'mkdir -p ~/backup', 'The folder exists now. With -p the command does not complain if the folder was already there.', { parts: [['mkdir', 'make a folder'], ['-p', 'fine if it exists already']], ok: (m) => !!m.get('/home/ops/backup') }),
      s('Copy the settings file', 'cp needs two things: what to copy, and where to put it.', 'cp /etc/billing/billing.conf ~/backup/', 'The copy is in your backup folder. The original did not change.', { parts: [['cp', 'copy'], ['/etc/billing/billing.conf', 'this file'], ['~/backup/', 'into this folder']], ok: has('/home/ops/backup/billing.conf', /7443/) }),
      s('Read your report before you send it', 'Always look at your result once. It takes two seconds.', 'cat ~/report.txt', 'Three lines: the name, the account and the port. This is your answer to the ticket.'),
    ],
  },
  'tidy-files': {
    story: 'Every file lands in one messy folder. You move the invoices to the finance folder, delete the leftovers, and leave the contracts alone.',
    words: ['path'],
    steps: [
      s('Go to the messy folder', 'You work in one folder at a time. cd moves you there.', 'cd /srv/dropbox', 'The prompt now shows /srv/dropbox. That is where you are.', { parts: [['cd', 'go to a folder'], ['/srv/dropbox', 'the folder']], ok: inFolder('/srv/dropbox') }),
      s('List every file', 'Look first, change later. This also looks inside the folders below.', 'find . -type f', 'Seven files. Three begin with INV, two are contracts, and two end in .tmp. One invoice hides in the folder old.', { parts: [['find .', 'search from here down. The dot means "here".'], ['-type f', 'show files, not folders']] }),
      s('Make the finance folder', 'The invoices need a place to go. The folder does not exist yet.', 'mkdir -p /srv/finance/invoices/2026-12', 'No message means it worked. -p also made the folder invoices on the way.', { ok: (m) => !!m.get('/srv/finance/invoices/2026-12') }),
      s('Move the three invoices', 'The star stands for any text, so INV-*.csv means every invoice.', 'mv INV-*.csv old/INV-*.csv /srv/finance/invoices/2026-12/', 'All three moved at once. mv takes the files away from the old place.', { parts: [['mv', 'move'], ['INV-*.csv', 'every invoice here'], ['old/INV-*.csv', 'every invoice in the folder old'], ['/srv/finance/invoices/2026-12/', 'the last one is where they go']], ok: (m) => ['INV-1038.csv', 'INV-1041.csv', 'INV-1042.csv'].every((f) => !!m.get(`/srv/finance/invoices/2026-12/${f}`)) }),
      s('Look before you delete', 'Linux has no recycle bin here. Check the list while it is still harmless.', 'find . -name "*.tmp"', 'Exactly two files. The contract called contract-tmp-notes.txt is not in the list, and that is right.', { parts: [['-name "*.tmp"', 'only names that end in .tmp']] }),
      s('Delete these two files', 'Use their exact names. Then nothing else can go by mistake.', 'rm upload-71.tmp old/upload-12.tmp', 'Both are gone for good.', { parts: [['rm', 'delete']], ok: (m) => !m.get('/srv/dropbox/upload-71.tmp') && !m.get('/srv/dropbox/old/upload-12.tmp') }),
      s('Check the finance folder', 'Show that the job is done.', 'ls -l /srv/finance/invoices/2026-12', 'Three invoices, ready for the finance job tonight.', { parts: [['ls', 'list a folder'], ['-l', 'with size, owner and date']] }),
    ],
  },
  'read-logs': {
    story: 'Customers see errors. The web server wrote 400 lines in its log. You find which page fails most, and which visitor sends the most requests.',
    words: ['log', 'status code', 'path'],
    steps: [
      s('Go to the folder with the log', 'Then you can write access.log and not the long path each time.', 'cd /var/log/nginx', 'The prompt shows the new folder.', { ok: inFolder('/var/log/nginx') }),
      s('Look at the first two lines', 'Learn what a line looks like before you search in it.', 'head -2 access.log', 'Count the words that are separated by spaces. Word 1 is the visitor’s address, word 7 is the page, and word 9 is the status code.', { parts: [['head', 'show the start of a file'], ['-2', 'two lines']] }),
      s('Show only the pages that failed', 'A status code of 500 or more means the server failed. awk can test one word and print another.', "awk '$9 >= 500 {print $7}' access.log | head -5", 'Five page names, and /api/quotes is in there often. Next you count them properly.', { parts: [['$9 >= 500', 'keep lines where word 9 is 500 or more'], ['{print $7}', 'show word 7, the page'], ['| head -5', 'only the first five']] }),
      s('Count each page', 'uniq -c counts equal lines, but only when they are next to each other. So sort first.', "awk '$9 >= 500 {print $7}' access.log | sort | uniq -c", 'Now each page has a number in front: how often it failed.', { parts: [['sort', 'put equal lines together'], ['uniq -c', 'merge them and count']] }),
      s('Save the worst page', 'Sort the numbers from high to low, keep the first line, and write it to the file that the ticket wants.', "awk '$9 >= 500 {print $7}' access.log | sort | uniq -c | sort -rn | head -1 > ~/worst-path.txt", 'It went into the file, so you see nothing here. You will read it at the end.', { parts: [['sort -rn', 'sort by number, largest first'], ['head -1', 'keep one line'], ['> ~/worst-path.txt', 'write it to a file']], ok: has('/home/ops/worst-path.txt', /^\s*(\d+\s+)?\/api\/quotes\s*$/) }),
      s('Find the busiest visitor the same way', 'The same chain answers the second question. Only the word changes: word 1, the address.', "awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -1 > ~/top-client.txt", 'You used one idea twice. That is why people learn this chain by heart.', { ok: has('/home/ops/top-client.txt', /^\s*(\d+\s+)?203\.0\.113\.44\s*$/) }),
      s('Read both answers', 'cat can show two files, one after the other.', 'cat ~/worst-path.txt ~/top-client.txt', '/api/quotes failed 39 times, and 203.0.113.44 sent 80 requests. Engineering now knows where to look.'),
    ],
  },
  'compare-configs': {
    story: 'The same email program works in staging but not in production. One setting is wrong. You find it by comparing the two settings files.',
    words: ['staging', 'production', 'configuration', 'service'],
    steps: [
      s('Ask the email program what is wrong', 'A service that fails leaves a message. Read it before you touch anything.', 'systemctl status mail-api', 'The line Active says failed. Further down it says: cannot reach smtp.internal.example:578. Remember the number 578.', { parts: [['systemctl', 'the tool that controls services'], ['status', 'how is it doing?'], ['mail-api', 'the name of the service']], also: /^journalctl .*mail-api/ }),
      s('Compare the two files', 'diff shows only the lines that are not the same, so you do not have to read everything.', 'diff /srv/staging/mail.conf /etc/mail/mail.conf', 'Lines with < are staging, lines with > are production. Environment and log level should differ. But 587 and 578? Two digits are swapped.', { parts: [['diff', 'what is different?'], ['/srv/staging/mail.conf', 'the file that works'], ['/etc/mail/mail.conf', 'the file that fails']] }),
      s('Keep a copy of the old file', 'If your change makes it worse, you can go back.', 'sudo cp /etc/mail/mail.conf /etc/mail/mail.conf.bak', 'You needed sudo because this file belongs to the administrator.', { parts: [root.sudo, ['cp', 'copy'], ['mail.conf.bak', 'the name of the copy. bak is short for backup.']], ok: has('/etc/mail/mail.conf.bak', /578/) }),
      s('Correct the number', 'nano is a simple text editor. It opens in the same window where you type commands.', 'sudo nano /etc/mail/mail.conf', 'You changed one line and left the rest alone. That is exactly what the ticket asked.', { parts: [root.sudo, ['nano', 'open a file to change it']], file: { path: '/etc/mail/mail.conf', from: 'smtp_port = 578', to: 'smtp_port = 587' }, ok: has('/etc/mail/mail.conf', /smtp_port = 587/) }),
      s('Start the service again', 'A program reads its settings only when it starts.', 'sudo systemctl restart mail-api', 'No message means it started.', { ok: running('mail-api') }),
      s('Check that it works', 'Never close a ticket without looking.', 'systemctl status mail-api', 'Active: active (running), and the last lines say it is connected. Customers get their emails again.', { also: /^systemctl is-active mail-api/ }),
    ],
  },
  permissions: {
    story: 'The payments program cannot open the file with its password, so it does not start. You let this one program read the file, and nobody else.',
    words: ['permissions', 'group', 'root', 'service'],
    steps: [
      s('Ask the program what is wrong', 'Start with the message that the service left.', 'systemctl status payments', 'Look for this line: cannot open /etc/payments/db.conf: Permission denied. The program may not read its own file.', { also: /^journalctl .*payments/ }),
      s('See who may open the file', 'Every file has an owner, a group, and rules for both.', 'ls -l /etc/payments/db.conf', 'It starts with -rw-------. Only the owner, root, may read it. The program runs as the account payments, so it stays outside.', { parts: [['ls -l', 'list with owner and rules'], ['rw-', 'r is read, w is write, - is no'], ['root root', 'in the answer: the owner, then the group']] }),
      s('Give the file to the group payments', 'The owner stays root. Only the group changes.', 'sudo chown root:payments /etc/payments/db.conf', 'The file now belongs to root and to the group payments. The group still has no rights. That is the next step.', { parts: [root.sudo, ['chown', 'change the owner'], ['root:payments', 'owner root, group payments']], ok: group('/etc/payments/db.conf', 'payments') }),
      s('Let the group read it', 'Each digit is one audience: owner, group, everyone else. 6 is read and write, 4 is read, 0 is nothing.', 'sudo chmod 640 /etc/payments/db.conf', 'The owner may read and write, the group may read, and others get nothing. 777 would also work, but then everybody could read the password.', { parts: [['chmod', 'change the rules'], ['6', 'owner: read and write'], ['4', 'group: read'], ['0', 'everyone else: nothing']], ok: mode('/etc/payments/db.conf', 0o640) }),
      s('Start the service again', 'It failed earlier, so it needs a new start.', 'sudo systemctl restart payments', 'No message means it started.', { ok: running('payments') }),
      s('Check that it runs', 'This is the short form of status.', 'systemctl is-active payments', 'The answer is one word: active.', { also: /^systemctl status payments/ }),
      s('Check that a stranger stays out', 'The auditor will test this, so test it first. You try to read the file as the account intern.', 'sudo -u intern cat /etc/payments/db.conf', 'Permission denied. This time an error is the right answer.', { parts: [['sudo -u intern', 'run this as the account intern']] }),
    ],
  },
  'broken-service': {
    story: 'The checkout program of a web shop stopped this morning, right after a new version. Customers cannot pay. You find out why, fix one line, and bring it back.',
    words: ['service', 'configuration', 'release', 'health check'],
    steps: [
      s('Ask the program what is wrong', 'Do not restart anything yet. A service that fails leaves a message, and it usually names the problem.', 'systemctl status checkout-api', 'Look for the line with fatal: required setting DATABASE_URL is missing in /etc/checkout/checkout.env. It names the setting and the file.', { parts: [['systemctl', 'the tool that controls services'], ['status', 'how is it doing?'], ['checkout-api', 'the name of the service']], also: /^journalctl .*checkout-api/ }),
      s('Read the settings file', 'The message told you which file to open.', 'cat /etc/checkout/checkout.env', 'There is a DB_URL, but the program wants DATABASE_URL. The value is right and the name is wrong.', { parts: [['cat', 'show what is in a file']] }),
      s('Find out what changed', 'The trouble began with the new version. A CHANGELOG lists what is new in each version.', 'cat /opt/checkout/CHANGELOG', 'Version 2.8.0 says: DB_URL is now called DATABASE_URL. Now you know the cause and not only the symptom.'),
      s('Correct the name', 'nano opens the file in an editor. Only the administrator may change this file, so start with sudo.', 'sudo nano /etc/checkout/checkout.env', 'The file is saved. The program does not know that yet, because it reads its settings only when it starts.', { parts: [root.sudo, ['nano', 'open a file to change it']], file: { path: '/etc/checkout/checkout.env', from: 'DB_URL=', to: 'DATABASE_URL=' }, ok: has('/etc/checkout/checkout.env', /^DATABASE_URL=\S+/m) }),
      s('Start the service again', 'Now a restart makes sense, because you fixed the cause.', 'sudo systemctl restart checkout-api', 'No message means it started.', { parts: [root.sudo, ['systemctl restart', 'stop it and start it again']], ok: running('checkout-api') }),
      s('Ask it for an answer, like a customer', 'A running program can still give wrong answers. curl opens a web address from the command line.', 'curl -i http://localhost:8080/health', '200 OK. The shop works again. localhost means "this same server", and 8080 is the port.', { parts: [['curl', 'open a web address'], ['-i', 'also show the status code'], ['localhost:8080', 'this server, port 8080']], also: /^curl .*(localhost|127\.0\.0\.1):8080/ }),
      s('Make it start after a reboot', 'Running now and starting by itself are two different things. The ticket asks for both.', 'sudo systemctl enable checkout-api', 'The message about a symlink is normal. It means: start this service at every boot.', { parts: [['enable', 'start it at every boot']], ok: (m) => !!m.services.get('checkout-api')?.enabled }),
    ],
  },
  'port-conflict': {
    story: 'The warehouse program cannot start, because another program already sits on its port. You find out who it is, stop only that one, and start the right program.',
    words: ['port', 'process', 'service'],
    steps: [
      s('Ask the program what is wrong', 'Always start with the message.', 'systemctl status inventory-api', 'Look for: listen tcp :8080: bind: address already in use. Somebody else has port 8080.', { also: /^journalctl .*inventory-api/ }),
      s('See who uses each port', 'This lists every open port and the program behind it.', 'sudo ss -tlnp', 'On the line with :8080 you see python3 and pid=2100. Port 9100 belongs to metrics-agent. Leave that one alone.', { parts: [root.sudo, ['ss', 'show connections'], ['-tlnp', 'open ports, as numbers, with the program']] }),
      s('Find out what it is', 'Never stop a program that you do not know. It could be important.', 'ps -f -p 2100', 'It is a small test web server that the account deploy started from /tmp/test-build. Somebody forgot it.', { parts: [['ps -f', 'show details of a program'], ['-p 2100', 'the one with the number 2100']], also: /^ps (aux|-ef)/ }),
      s('Ask it to stop', 'kill sounds hard, but it only asks the program to finish.', 'sudo kill 2100', 'No message means the request was sent. Port 8080 is free now.', { ok: (m) => !m.listeners.some((l) => l.port === 8080 && l.name === 'python3') }),
      s('Start the warehouse program', 'The port is free, so it can start.', 'sudo systemctl start inventory-api', 'No message means it started.', { ok: running('inventory-api'), also: /restart inventory-api/ }),
      s('Check that it answers', 'Ask it for its health.', 'curl http://localhost:8080/health', 'The answer is "status":"ok". The scanners work again.', { also: /^curl .*:8080/ }),
    ],
  },
  'git-first-change': {
    story: 'A web page shows an old email address. You correct it the way teams do it: on your own branch, with a message, so that a colleague can check it first.',
    words: ['repository', 'branch', 'commit'],
    steps: [
      s('Go to the project folder', 'Git commands work inside the project.', 'cd ~/status-page', 'The prompt shows ~/status-page.', { ok: inFolder('/home/ops/status-page') }),
      s('See where you stand', 'Type this whenever you feel lost in Git. It never changes anything.', 'git status', 'You are on the branch main, and nothing has changed yet.'),
      s('Make your own branch', 'main is the version that everybody uses. You do your work beside it.', 'git switch -c fix-support-email', 'You are now on the new branch fix-support-email. main is safe.', { parts: [['git switch', 'go to a branch'], ['-c', 'create it first'], ['fix-support-email', 'its name']], ok: (m) => !!m.repos.get('/home/ops/status-page')?.branches['fix-support-email'] }),
      s('Correct the address', 'nano opens the file in an editor.', 'nano contact.txt', 'The file is saved on your branch.', { file: { path: '/home/ops/status-page/contact.txt', from: 'support@old-company.example', to: 'help@company.example' }, ok: has('/home/ops/status-page/contact.txt', /help@company\.example/) }),
      s('Read your own change', 'Look at exactly what you are going to save.', 'git diff', 'The line with - is the old address, and the line with + is the new one. Nothing else changed.'),
      s('Pick the file', 'Saving in Git has two parts. First you pick what belongs to the change.', 'git add contact.txt', 'No message means the file is picked.', { also: /^git add (\.|-A)$/ }),
      s('Save the change with a message', 'The message helps the next person to understand why.', 'git commit -m "Correct the support email address"', '1 file changed. This saved change is called a commit.', { parts: [['git commit', 'save what you picked'], ['-m "..."', 'the message']], ok: (m) => { const b = m.repos.get('/home/ops/status-page')!.branches; return !!b['fix-support-email'] && b['fix-support-email'] !== b['main']; } }),
      s('Look at the history', 'This lists every saved change, newest first.', 'git log --oneline', 'Your commit is on top, on your branch. main still points to the one below.'),
    ],
  },
  'disk-full': {
    story: 'The disk of a server is completely full, so new orders cannot be saved. You free space without losing one order and without stopping the order program.',
    words: ['log', 'process', 'service'],
    steps: [
      s('Read the note from the night shift', 'A colleague left a message in your home folder.', 'cat ~/handover.txt', 'They deleted a big file, but the disk stayed full. That is a clue. Keep it in mind.'),
      s('See how full the disk is', 'Measure first, so that you can prove later that it got better.', 'df -h', 'The line with / at the end says 100%. Avail is 0: no space at all.', { parts: [['df', 'how full are the disks?'], ['-h', 'with sizes that people can read']] }),
      s('Find the big files', 'Look for single files that are larger than 1 GB.', 'sudo find /var -size +1G', 'Two files. orders.db is the only copy of the orders, so do not touch it. debug.log is only a diary, and it is huge.', { parts: [['find /var', 'search in /var and below'], ['-size +1G', 'larger than 1 GB']] }),
      s('Empty the log', 'Do not delete it: the order program has it open, and a deleted open file keeps its space. Emptying works at once.', 'sudo truncate -s 0 /var/log/orders/debug.log', 'The file still exists but is empty. The order program did not notice.', { parts: [['truncate', 'cut a file'], ['-s 0', 'to size zero']], ok: (m) => !!m.get('/var/log/orders/debug.log') && !(m.get('/var/log/orders/debug.log') as { size?: number }).size }),
      s('Look for deleted files that still use space', 'This explains the note from the night shift.', 'sudo lsof +L1', 'report-worker still holds export.log, marked (deleted). The file has no name any more, but it keeps its space until the program lets go.', { parts: [['lsof', 'list open files'], ['+L1', 'only those that were deleted']] }),
      s('Make that program let go', 'A restart closes its old files. You may restart this one. Only orders-api must keep running.', 'sudo systemctl restart report-worker', 'The space is free now.', { ok: (m) => m.ghosts().length === 0 }),
      s('Measure again', 'Compare it with step 2.', 'df -h', 'From 100% down to 26%. Orders can be saved again.'),
    ],
  },
  'user-access': {
    story: 'One engineer left today, and a new one starts. You close every way in for the first, and open exactly what the second needs.',
    words: ['SSH', 'key', 'group', 'permissions', 'root'],
    steps: [
      s('See what dmarsh can do', 'Check which access exists before you remove it.', 'id dmarsh', 'dmarsh is in the group sudo. That means administrator rights, and they must go.', { parts: [['id', 'show an account and its groups']] }),
      s('Block the password and the login', 'Two changes in one command.', 'sudo usermod -L -s /usr/sbin/nologin dmarsh', 'No message means it worked. But an SSH key would still open the door, so go on.', { parts: [['usermod', 'change an account'], ['-L', 'lock the password'], ['-s /usr/sbin/nologin', 'no command line after sign-in']], ok: (m) => !!m.users.get('dmarsh')?.locked && /nologin/.test(m.users.get('dmarsh')!.shell) }),
      s('Take away the administrator rights', 'Remove dmarsh from the group sudo.', 'sudo gpasswd -d dmarsh sudo', 'dmarsh is an ordinary account now.', { parts: [['gpasswd -d', 'delete a member'], ['dmarsh', 'who'], ['sudo', 'from which group']], ok: (m) => !m.groupsOf('dmarsh').includes('sudo') }),
      s('Delete the old key', 'A key works without a password. People often forget this door.', 'sudo rm /home/dmarsh/.ssh/authorized_keys', 'Every way in is closed. The rest of the home folder stays, because the audit needs it.', { ok: (m) => !m.read('/home/dmarsh/.ssh/authorized_keys').trim() }),
      s('Create the account for lreyes', 'One command makes the account, its home folder and its group.', 'sudo useradd -m -s /bin/bash -G platform lreyes', 'No message means lreyes exists.', { parts: [['useradd', 'add an account'], ['-m', 'make a home folder'], ['-s /bin/bash', 'give it the normal command line'], ['-G platform', 'put it in the group platform']], ok: (m) => !!m.users.get('lreyes') }),
      s('Make a folder for the key', 'SSH looks for keys in a folder called .ssh. The dot makes it hidden.', 'sudo mkdir -p /home/lreyes/.ssh', 'The folder exists.', { ok: (m) => !!m.get('/home/lreyes/.ssh') }),
      s('Put the key in place', 'SSH expects the file name authorized_keys.', 'sudo cp /srv/keys/lreyes.pub /home/lreyes/.ssh/authorized_keys', 'The key is there, but it belongs to root, because you used sudo. Fix that next.', { ok: has('/home/lreyes/.ssh/authorized_keys', /lreyes@laptop/) }),
      s('Give the folder to lreyes', 'SSH refuses a key that belongs to somebody else.', 'sudo chown -R lreyes:lreyes /home/lreyes/.ssh', 'The folder and the key belong to lreyes.', { parts: [['chown', 'change the owner'], ['-R', 'the folder and everything in it'], ['lreyes:lreyes', 'owner and group']], ok: (m) => m.get('/home/lreyes/.ssh/authorized_keys')?.owner === 'lreyes' && m.get('/home/lreyes/.ssh')?.owner === 'lreyes' }),
      s('Close the folder for everyone else', '7 means read, write and enter, for the owner only.', 'sudo chmod 700 /home/lreyes/.ssh', 'Only lreyes can look inside.', { ok: mode('/home/lreyes/.ssh', 0o700) }),
      s('Close the key file too', '6 means read and write, for the owner only.', 'sudo chmod 600 /home/lreyes/.ssh/authorized_keys', 'SSH accepts the key now.', { ok: mode('/home/lreyes/.ssh/authorized_keys', 0o600) }),
      s('Check the new account', 'Look at the result once.', 'id lreyes', 'lreyes is in the group platform, and not in sudo. Exactly what the ticket asked.'),
    ],
  },
  'stuck-job': {
    story: 'A report job cannot start, because an older copy of it hangs since last night. You stop the old copy, clean up what it left behind, and start the job again.',
    words: ['process', 'lock file', 'service'],
    steps: [
      s('Read why the job does not start', 'The log of the service names the reason.', 'journalctl -u report-sync -n 5', 'A lock file exists, made by the process with the number 2101. The job thinks another copy is still at work.', { parts: [['journalctl', 'read the logs'], ['-u report-sync', 'of this service'], ['-n 5', 'the last five lines']], also: /^systemctl status report-sync/ }),
      s('Look at process 2101', 'Is it really there, and what is it?', 'ps -f -p 2101', 'It is an old report-sync from last night. STIME shows when it started. It is not ledger-db, so you may stop it.', { parts: [['ps -f', 'show details'], ['-p 2101', 'of this number']], also: /^(pgrep|ps)/ }),
      s('Ask it to stop', 'Always ask first. Then a program can finish its work.', 'sudo kill 2101', 'The request was sent. Next you check whether it listened.'),
      s('Check whether it stopped', 'Search for it by name.', 'pgrep -af report-sync', 'Still there. It hangs so badly that it ignores the request.', { parts: [['pgrep', 'find processes by name'], ['-af', 'with the full command']], also: /^ps / }),
      s('Force it to stop', 'kill -9 ends a process at once. Use it only when asking did not help.', 'sudo kill -9 2101', 'It is gone. But it had no chance to clean up, so its lock file is still there.', { parts: [['-9', 'do not ask, end it now']], ok: (m) => !m.procs.some((p) => String(p.pid) === m.vars['old']) }),
      s('Remove the old lock file', 'The process is gone, so the lock is a lie now.', 'sudo rm /run/report-sync.lock', 'Nothing stops the job any more.', { ok: (m) => !m.get('/run/report-sync.lock') }),
      s('Start the job', 'Now it can run as a service.', 'sudo systemctl start report-sync', 'No message means it started.', { ok: running('report-sync'), also: /restart report-sync/ }),
      s('Check it', 'Read the state and the last lines.', 'systemctl status report-sync', 'active (running) and sync started. ledger-db never noticed anything.', { also: /^systemctl is-active report-sync/ }),
    ],
  },
  'proxy-502': {
    story: 'The shop shows "502 Bad Gateway". A web server called nginx takes every visitor and passes them to the shop program. Somewhere between the two, the connection is broken.',
    words: ['nginx', 'port', 'status code', 'configuration'],
    steps: [
      s('See what the customer sees', 'Open the page from the command line.', 'curl -i http://localhost/', '502 Bad Gateway. nginx answers, so nginx is fine. It got no answer from the shop behind it.', { parts: [['curl', 'open a web address'], ['-i', 'also show the status code']] }),
      s('Ask nginx where it tried to go', 'Its log names the address.', 'journalctl -u nginx -n 3', 'Look at the end: upstream http://127.0.0.1:3001. nginx knocks at port 3001, and nobody opens.', { parts: [['-u nginx', 'the log of nginx'], ['-n 3', 'the last three lines']] }),
      s('See where the shop really is', 'List every open port with its program.', 'sudo ss -tlnp', 'shop-api listens at 3000, not at 3001. You found the cause.'),
      s('Find the wrong number in the settings', 'Look at the file that tells nginx where to send visitors.', 'cat /etc/nginx/conf.d/shop.conf', 'proxy_pass http://127.0.0.1:3001 is the wrong line. The part about /status is fine, so leave it.'),
      s('Correct the number', 'sed replaces text in a file without opening an editor.', "sudo sed -i 's/:3001/:3000/' /etc/nginx/conf.d/shop.conf", 'The file is right now, but nginx still uses the old settings.', { parts: [['sed', 'change text'], ['-i', 'in the file itself'], ['s/:3001/:3000/', 'swap the first text for the second']], ok: has('/etc/nginx/conf.d/shop.conf', /:3000/) }),
      s('Test the file before you use it', 'A typing mistake here would take the shop and the monitoring down.', 'sudo nginx -t', 'syntax is ok and test is successful. Now it is safe.'),
      s('Load the new settings', 'Use reload, not restart. reload does not cut off anybody.', 'sudo systemctl reload nginx', 'No message means it worked, and nginx never stopped.', { ok: (m) => { const r = m.http('localhost', 80, '/'); return typeof r !== 'string' && r.status === 200; } }),
      s('Open the shop again', 'The same question as in step 1.', 'curl -i http://localhost/', '200 OK. Customers can buy again.'),
      s('Check the other page too', 'The ticket says that /status must stay online.', 'curl -i http://localhost/status', '200 OK. You fixed one thing and broke nothing.'),
    ],
  },
  'ssh-hardening': {
    story: 'Strangers try passwords on this server all day. You turn off sign-in with a password and sign-in as root. Somebody tried already, but it had no effect, and you find out why.',
    words: ['SSH', 'root', 'key', 'configuration'],
    steps: [
      s('See which rules really count', 'Do not trust the file. Ask SSH what it uses.', 'sudo sshd -T | grep -E "passwordauth|permitroot"', 'Both say yes. So passwords and root are still allowed, whatever the file says.', { parts: [['sshd -T', 'print the settings in use'], ['grep -E "a|b"', 'keep lines with a or with b']], also: /^sudo sshd -T/ }),
      s('Find these lines in the file', 'With -n you also see the line numbers.', 'grep -n -E "PasswordAuth|PermitRoot" /etc/ssh/sshd_config', 'Each rule is there twice: yes near the top and no at the end. SSH uses the first one it finds. That is the mistake.', { also: /^(cat|grep|less) .*sshd_config/ }),
      s('Turn off sign-in as root', 'Change the first line, because that one counts.', "sudo sed -i 's/^PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config", 'The first rule is fixed. SSH does not use it yet.', { parts: [['sed -i', 'change text in the file'], ['^', 'only at the start of a line'], ['s/old/new/', 'swap old for new']], ok: (m) => !/^PermitRootLogin yes/m.test(m.read('/etc/ssh/sshd_config')) }),
      s('Turn off passwords', 'The same change for the second rule.', "sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config", 'Both first lines now say no. Keys still work.', { ok: (m) => !/^PasswordAuthentication yes/m.test(m.read('/etc/ssh/sshd_config')) }),
      s('Check the file for mistakes', 'A mistake here could lock you out of the server.', 'sudo sshd -t', 'Nothing appears, and that is the good answer. A mistake would be printed here.'),
      s('Load the new rules', 'reload keeps the open connections alive, also your own.', 'sudo systemctl reload ssh', 'SSH uses the new rules now.', { ok: (m) => { const v = JSON.parse(m.vars['sshd'] ?? '{}') as Record<string, string>; return v['passwordauthentication'] === 'no' && v['permitrootlogin'] === 'no'; }, also: /restart ssh/ }),
      s('Ask again which rules count', 'The same question as in step 1.', 'sudo sshd -T | grep -E "passwordauth|permitroot"', 'Both say no. Guessing passwords is useless now.', { also: /^sudo sshd -T/ }),
    ],
  },
  'name-resolution': {
    story: 'A database moved to a new address last night. Every server found it, except this one. Something on this server still remembers the old address.',
    words: ['DNS', 'service', 'port'],
    steps: [
      s('Read what the program tried', 'The log shows which address it used.', 'journalctl -u orders-worker -n 5', 'It tried 10.20.9.9 and got no answer. Remember this address.', { also: /^systemctl status orders-worker/ }),
      s('Ask the phone book for the address', 'dig asks DNS directly.', 'dig +short db.internal.example', 'DNS says 10.20.3.7. That is the new address, and it is right.', { parts: [['dig', 'ask DNS'], ['+short', 'only the answer']] }),
      s('Ask the way a program asks', 'Programs do not always ask DNS first.', 'getent hosts db.internal.example', '10.20.9.9, the old address. So this server has its own idea of where the database is.', { parts: [['getent hosts', 'which address do programs get?']] }),
      s('Look at the server’s private list', 'Linux reads the file /etc/hosts before it asks DNS.', 'cat /etc/hosts', 'There it is: 10.20.9.9 with the note "temporary, remove after the 2024 migration". Nobody removed it.'),
      s('Delete that line', 'Do not write the new address into it. Then it would break again at the next move.', "sudo sed -i '/db.internal.example/d' /etc/hosts", 'The line is gone, and the server asks DNS again.', { parts: [['sed -i', 'change the file'], ['/db.internal.example/', 'find lines with this text'], ['d', 'delete them']], ok: (m) => !m.hostsEntry('db.internal.example') }),
      s('Start the program again', 'It gave up earlier.', 'sudo systemctl restart orders-worker', 'No message means it started.', { ok: running('orders-worker') }),
      s('Check it', 'One word is enough.', 'systemctl is-active orders-worker', 'active. The orders go out again.', { also: /^(systemctl status|journalctl .*) ?orders-worker/ }),
    ],
  },
  'systemd-unit': {
    story: 'Somebody starts a program by hand, and it stops as soon as they sign out. You turn it into a service, so that Linux starts it, watches it, and restarts it.',
    words: ['service', 'unit file', 'port'],
    steps: [
      s('Read how the program starts', 'You need its exact path.', 'cat /opt/notifier/README', 'It starts with /opt/notifier/notifier, listens on port 8085, and must never run as root.'),
      s('Write the unit file', 'This file tells Linux what to start, as whom, and what to do when it fails. Service files live in /etc/systemd/system.', 'sudo nano /etc/systemd/system/notifier.service', 'The plan is written. Linux has not read it yet.', {
        parts: [['ExecStart', 'the program to start'], ['User', 'the account that runs it, not root'], ['Restart=on-failure', 'start it again when it crashes'], ['WantedBy=multi-user.target', 'start it at every boot']],
        file: { path: '/etc/systemd/system/notifier.service', text: '[Unit]\nDescription=Notifier\nAfter=network.target\n\n[Service]\nExecStart=/opt/notifier/notifier\nUser=notifier\nRestart=on-failure\n\n[Install]\nWantedBy=multi-user.target\n' },
        ok: (m) => { const t = m.read('/etc/systemd/system/notifier.service'); return /^ExecStart=\/opt\/notifier\/notifier/m.test(t) && /^User=notifier/m.test(t) && /^Restart=(on-failure|always)/m.test(t) && /^WantedBy=/m.test(t); },
      }),
      s('Tell Linux to read the new file', 'It does not look for new files by itself.', 'sudo systemctl daemon-reload', 'No message means it knows your service now.', { parts: [['daemon-reload', 'read all service files again']] }),
      s('Start it now and at every boot', 'One command does both.', 'sudo systemctl enable --now notifier', 'The message about a symlink is normal. The service is on.', { parts: [['enable', 'start at every boot'], ['--now', 'and also right now']], ok: (m, sh) => running('notifier')(m, sh) && !!m.services.get('notifier')?.enabled }),
      s('Check its state', 'Look for the words enabled and running.', 'systemctl status notifier', 'enabled, and active (running). Nobody has to stay signed in any more.', { also: /^systemctl is-active notifier/ }),
      s('Ask it for an answer', 'The README said port 8085.', 'curl http://localhost:8085/health', 'The answer is "status":"ok".', { also: /^curl .*:8085/ }),
    ],
  },
  'git-undo-release': {
    story: 'Payments stopped after one of several changes. You find the bad change in the history and undo only that one. The holiday banner, which came later, must stay.',
    words: ['repository', 'commit', 'status code'],
    steps: [
      s('See the problem yourself', 'Ask the checkout for its health.', 'curl -i http://localhost:8080/health', '503 with "gateway unavailable". Payments are down.', { also: /^curl .*:8080/ }),
      s('Go to the folder with the settings', 'This folder is kept in Git, so its history is there.', 'cd /srv/shop-config', 'The prompt shows /srv/shop-config.', { ok: inFolder('/srv/shop-config') }),
      s('List the last changes', 'One line for each change, newest first.', 'git log --oneline', 'The second line says: Move payments to the new gateway. That sounds like the cause. The newest one is the banner.'),
      s('Look inside that change', 'Make sure before you undo it.', 'git show HEAD~1', 'It changed pay.internal.example to pay-v2.internal.example, and nothing else. This is the one.', { parts: [['git show', 'show one change'], ['HEAD', 'the newest one'], ['~1', 'one step before it']], also: /^git show 33d66d2/ }),
      s('Undo only this change', 'Git makes a new change that does the opposite. The history stays complete.', 'git revert --no-edit HEAD~1', 'Git made a new commit that begins with Revert. The banner is untouched.', { parts: [['git revert', 'do the opposite of a change'], ['--no-edit', 'use the standard message']], ok: has('/srv/shop-config/payments.conf', /gateway=pay\.internal\.example/) }),
      s('Share the fix', 'Until now it exists only on this server.', 'git push', 'main -> main. Your team has the fix too.', { ok: (m) => { const r = m.repos.get('/srv/shop-config')!; return r.commits.get(r.remote!['main']!)!.tree['payments.conf']!.includes('gateway=pay.internal.example'); } }),
      s('Start the checkout again', 'It reads the settings only when it starts.', 'sudo systemctl restart checkout', 'No message means it started.', { ok: (m) => { const r = m.http('localhost', 8080, '/health'); return typeof r !== 'string' && r.status === 200; } }),
      s('Check the payments', 'The same question as in step 1.', 'curl -i http://localhost:8080/health', '200 OK and "payments":"ok". Customers can pay.', { also: /^curl .*:8080/ }),
    ],
  },
  'backup-timer': {
    story: 'A nightly backup failed for two months, and nobody noticed. You set up a new one with a clock, run it once by hand, and prove that the copy is there.',
    words: ['backup', 'script', 'timer', 'unit file', 'permissions'],
    steps: [
      s('Read the backup script', 'Know what it does before you let it run every night.', 'cat /usr/local/bin/backup-db.sh', 'It copies the database to /var/backups and puts today’s date in the name.'),
      s('Check whether it may run', 'A script needs the right to be executed.', 'ls -l /usr/local/bin/backup-db.sh', '-rw-r--r-- has no x. Without x it cannot run. Perhaps that is why the old job failed.', { parts: [['x', 'in the answer: may be run as a program']] }),
      s('Allow it to run', '7 is everything for the owner. 5 is read and run for the others.', 'sudo chmod 755 /usr/local/bin/backup-db.sh', 'The script may run now.', { ok: (m) => ((m.get('/usr/local/bin/backup-db.sh')?.mode ?? 0) & 0o111) === 0o111 }),
      s('Describe the job', 'The first of two files. It says what to run.', 'sudo nano /etc/systemd/system/backup-db.service', 'The job is described. It has no clock yet.', {
        parts: [['Type=oneshot', 'it runs once and ends'], ['ExecStart', 'the script to run']],
        file: { path: '/etc/systemd/system/backup-db.service', text: '[Unit]\nDescription=Database backup\n\n[Service]\nType=oneshot\nExecStart=/usr/local/bin/backup-db.sh\n' },
        ok: has('/etc/systemd/system/backup-db.service', /^Type=oneshot[\s\S]*^ExecStart=\/usr\/local\/bin\/backup-db\.sh/m),
      }),
      s('Describe the clock', 'The second file says when. It has the same name, but it ends in .timer.', 'sudo nano /etc/systemd/system/backup-db.timer', 'Every day at 02:00. If the server was off, it runs at the next start.', {
        parts: [['OnCalendar=*-*-* 02:00:00', 'every day at 02:00'], ['Persistent=true', 'catch up on a missed run'], ['WantedBy=timers.target', 'switch the clock on at every boot']],
        file: { path: '/etc/systemd/system/backup-db.timer', text: '[Unit]\nDescription=Nightly database backup\n\n[Timer]\nOnCalendar=*-*-* 02:00:00\nPersistent=true\n\n[Install]\nWantedBy=timers.target\n' },
        ok: has('/etc/systemd/system/backup-db.timer', /^OnCalendar=.*2:00[\s\S]*^Persistent=(true|yes)[\s\S]*^WantedBy=/m),
      }),
      s('Tell Linux to read both files', 'It does not see new files by itself.', 'sudo systemctl daemon-reload', 'No message means it read them.'),
      s('Run the backup once now', 'Do not wait until 02:00 to find out whether it works.', 'sudo systemctl start backup-db', 'No message means it ran and finished.', { ok: (m) => !!m.get('/var/backups/app-2026-12-16.db') }),
      s('Look for the copy', 'A job that finished is not proof. The file is.', 'ls -l /var/backups', 'app-2026-12-16.db is there, with a size of 17 and not 0.'),
      s('Switch on the clock', 'Enable the timer and not the service.', 'sudo systemctl enable --now backup-db.timer', 'The message about a symlink is normal.', { ok: (m, sh) => running('backup-db.timer')(m, sh) && !!m.services.get('backup-db.timer')?.enabled }),
      s('Check the clock', 'List all timers.', 'systemctl list-timers', 'backup-db.timer is in the list with 02:00:00. It runs every night from now on.'),
    ],
  },
  'restore-backup': {
    story: 'The accounts database is damaged, and the program does not start. Three backups exist, but one of them may be broken too. You find the newest good one and put it back.',
    words: ['backup', 'checksum', 'permissions', 'service'],
    steps: [
      s('Read what the program says', 'Is it really the file?', 'journalctl -u ledger -n 4', 'file is damaged, end marker missing. Yes, the data file is broken.', { also: /^systemctl status ledger/ }),
      s('Go to the backups', 'Everything you need is in this folder.', 'cd /var/backups/ledger', 'The prompt shows the folder.', { ok: inFolder('/var/backups/ledger') }),
      s('Compare the backups', 'Look at the dates and the sizes.', 'ls -l', 'The newest one, from 16 December, has 28 bytes. The others have 50. That is suspicious.'),
      s('Test each copy', 'When the backups were made, their fingerprints were saved in SHA256SUMS. Compare them now.', 'sha256sum -c SHA256SUMS', '14 and 15 December say OK. 16 December says FAILED. So the newest good copy is from 15 December.', { parts: [['sha256sum', 'calculate the fingerprint'], ['-c', 'and compare it with the list']] }),
      s('Stop the program', 'Nobody may write while you replace the file.', 'sudo systemctl stop ledger', 'No message means it is stopped.'),
      s('Keep the damaged file', 'It may hold entries that no backup has. The team will look at it later.', 'sudo cp /var/lib/ledger/ledger.db /var/backups/ledger/damaged.db', 'The damaged file is safe. Now you may overwrite the original.', { ok: (m) => m.read('/var/backups/ledger/damaged.db').includes('\u0000') }),
      s('Put the good copy in place', 'Use the one from 15 December.', 'sudo cp ledger-2026-12-15.db /var/lib/ledger/ledger.db', 'The data is back.', { ok: (m) => m.read('/var/lib/ledger/ledger.db') === m.vars['good'] }),
      s('Make sure that ledger owns the file', 'You copied it as administrator, so the owner can be wrong.', 'sudo chown ledger:ledger /var/lib/ledger/ledger.db', 'Owner and group are ledger.', { parts: [['chown', 'change the owner'], ['ledger:ledger', 'owner and group']] }),
      s('Keep everyone else out', '6 is read and write for the owner, and 0 is nothing for the rest.', 'sudo chmod 600 /var/lib/ledger/ledger.db', 'Only ledger can open it.', { parts: [['chmod 600', 'only the owner may read and write']] }),
      s('Start the program', 'Now it should find a healthy file.', 'sudo systemctl start ledger', 'No message means it started.', { ok: running('ledger'), also: /restart ledger/ }),
      s('Prove that the data is there', 'A restore counts only when the program can read it.', 'journalctl -u ledger -n 2', 'opened database, 48211 rows. Tell the team that the entries after the backup of 15 December are missing.', { also: /^(curl .*:8090|systemctl status ledger)/ }),
    ],
  },
  'health-script': {
    story: 'A release robot wants to know one thing: are all servers healthy? It cannot read text. It only understands a number: 0 for yes, anything else for no. You write the script that answers.',
    words: ['script', 'pipeline', 'exit code', 'health check'],
    steps: [
      s('See which servers to check', 'The names are in a file, so the script must work with any list.', 'cat /srv/hosts.txt', 'Three servers, one on each line.'),
      s('Ask the first server by hand', 'Try it once yourself before you write a script.', 'curl -i http://app-1.internal.example:8080/health', '200 OK. This one is healthy.', { also: /^curl .*app-1/ }),
      s('Ask the second server', 'Compare the status code.', 'curl -i http://app-2.internal.example:8080/health', '503 Service Unavailable. It answers, but it is not healthy. Your script must notice this.', { also: /^curl .*app-2/ }),
      s('Write the script', 'It does what you just did, once for every name in the list, and remembers whether one failed.', 'nano ~/check.sh', 'The script is saved. It cannot run yet.', {
        parts: [['#!/bin/bash', 'run this file with Bash'], ['failed=0', 'so far nothing is wrong'], ['for h in ...; do', 'repeat for every name. $h is the name.'], ['curl -fs', 'ask quietly. -f makes a code like 503 count as a failure.'], ['exit $failed', 'end with 0 or 1, the answer for the robot']],
        file: { path: '/home/ops/check.sh', text: '#!/bin/bash\nfailed=0\nfor h in $(cat /srv/hosts.txt); do\n  if curl -fs "http://$h:8080/health" > /dev/null; then\n    echo "OK $h"\n  else\n    echo "FAIL $h"\n    failed=1\n  fi\ndone\nexit $failed\n' },
        ok: has('/home/ops/check.sh', /^#![\s\S]*curl[\s\S]*exit/),
      }),
      s('Allow it to run', 'A new file is only text until you say that it is a program.', 'chmod +x ~/check.sh', 'No message means it may run now.', { parts: [['+x', 'add the right to run it']], ok: (m) => ((m.get('/home/ops/check.sh')?.mode ?? 0) & 0o100) > 0 }),
      s('Run it', 'Write its path to start it.', '~/check.sh', 'OK, FAIL, OK. The same result as your own test.', { also: /^(bash |\.\/)?(~\/)?check\.sh/ }),
      s('Read the answer for the robot', '$? holds the number that the last command left behind.', 'echo $?', '1, because one server is sick. With three healthy servers it would be 0.'),
    ],
  },
  'safe-deploy': {
    story: 'A bad version stayed online for 40 minutes, because nobody was awake to undo it. You write a script that puts a new version online, tests it, and goes back by itself when the test fails.',
    words: ['script', 'deploy', 'link', 'health check', 'exit code'],
    steps: [
      s('See which version is online', 'A link called current points to the version in use.', 'readlink /opt/shop/current', 'It points to v41. To change the version, you change where the link points.', { parts: [['readlink', 'where does this link point?']], also: /^ls -l.* \/opt\/shop/ }),
      s('See which versions exist', 'Every version has its own folder.', 'ls /opt/shop/releases', 'v41, v42 and v43. One of them is bad, and your script will find out.'),
      s('Write the script', 'Three parts: switch, test, go back. Notice that it saves the old version before it changes anything.', 'nano ~/deploy.sh', 'The script is saved.', {
        parts: [['$1', 'the word after the script name, such as v43'], ['old=$(readlink ...)', 'remember the version of now'], ['ln -sfn', 'point the link somewhere else'], ['if curl -fs ...; then', 'did the health check answer well?'], ['exit 1', 'tell the pipeline that it failed']],
        file: { path: '/home/ops/deploy.sh', text: '#!/bin/bash\nnew="/opt/shop/releases/$1"\nold=$(readlink /opt/shop/current)\nsudo ln -sfn "$new" /opt/shop/current\nsudo systemctl restart shop\nif curl -fs http://localhost:8080/health > /dev/null; then\n  echo "$1 is online"\nelse\n  echo "$1 failed, going back to $old"\n  sudo ln -sfn "$old" /opt/shop/current\n  sudo systemctl restart shop\n  exit 1\nfi\n' },
        ok: has('/home/ops/deploy.sh', /^#![\s\S]*readlink[\s\S]*curl[\s\S]*exit 1/),
      }),
      s('Allow it to run', 'Make the file a program.', 'chmod +x ~/deploy.sh', 'No message means it may run now.', { ok: (m) => ((m.get('/home/ops/deploy.sh')?.mode ?? 0) & 0o100) > 0 }),
      s('Try the bad version', 'Test the way back first. That is the part you need at night.', '~/deploy.sh v42', 'v42 failed, going back to v41. The shop was never left with a bad version.', { also: /deploy\.sh v42/ }),
      s('Read the exit code', 'The pipeline looks at this number.', 'echo $?', '1 means failed. The pipeline would stop here and tell somebody.'),
      s('Put the good version online', 'Now a version that works.', '~/deploy.sh v43', 'v43 is online.', { also: /deploy\.sh v43/ }),
      s('Check it like a customer', 'Ask the shop which version answers.', 'curl http://localhost:8080/health', 'It says v43. You wrote a deployment that undoes itself.', { also: /^curl .*:8080/ }),
    ],
  },
  'leaked-key': {
    story: 'A secret key was saved in Git by mistake, so everybody with a copy of the project has it. You make a new key, let the mail program use it, and stop Git from keeping the file.',
    words: ['key', 'repository', 'commit', 'permissions'],
    steps: [
      s('Go to the project', 'The secret is in a file called .env in this folder.', 'cd /srv/mailer', 'The prompt shows /srv/mailer.', { ok: inFolder('/srv/mailer') }),
      s('See when it got into Git', 'Ask for the history of this one file.', 'git log --oneline -- .env', 'It came in with "Make local setup easier", nine days ago. Everyone who copied the project since then has the key.', { parts: [['-- .env', 'only changes to this file']] }),
      s('Make a new key', 'Replace the key first. While the old one works, cleaning up does not help.', 'openssl rand -hex 24 | sudo tee /etc/mailer/api.key > /dev/null', 'A new random key is in the file, and it never appeared on the screen.', { parts: [['openssl rand -hex 24', 'make 48 random characters'], ['| sudo tee FILE', 'write them to a protected file'], ['> /dev/null', 'and show nothing here']], ok: (m) => /^[\w+/=-]{32,}$/.test(m.read('/etc/mailer/api.key').trim()) }),
      s('Give the file to the group mailer', 'Only root and the mail program should have it.', 'sudo chown root:mailer /etc/mailer/api.key', 'Owner root, group mailer.', { ok: group('/etc/mailer/api.key', 'mailer') }),
      s('Keep everyone else out', '6 for the owner, 4 for the group, 0 for the rest.', 'sudo chmod 640 /etc/mailer/api.key', 'mailer may read it, and strangers may not.', { ok: mode('/etc/mailer/api.key', 0o640) }),
      s('Let the mail program use the new key', 'It reads the key when it starts.', 'sudo systemctl restart mailer', 'No message means it started.', { ok: (m) => !!m.vars['key'] && m.vars['key'] === m.read('/etc/mailer/api.key').trim() && /^[\w+/=-]{32,}$/.test(m.vars['key']) }),
      s('Check that it loaded the new key', 'Read the last two lines of its log.', 'journalctl -u mailer -n 2', 'API key loaded, 48 characters. The old key was shorter, so this is the new one.', { also: /^systemctl status mailer/ }),
      s('Tell Git to forget the file', 'With --cached the file stays on the disk, but Git stops tracking it.', 'git rm --cached .env', 'rm .env means: gone from Git, still on the disk.', { parts: [['git rm', 'remove from Git'], ['--cached', 'but keep the file itself']] }),
      s('Tell Git to ignore it from now on', 'Then nobody can add it again by mistake.', 'echo ".env" >> .gitignore', 'The name .env is in the list of files that Git ignores.', { ok: has('/srv/mailer/.gitignore', /^\/?\.env$/m) }),
      s('Pick the new list', 'The file .gitignore belongs to the change too.', 'git add .gitignore', 'No message means it is picked.', { also: /^git add (\.|-A)$/ }),
      s('Save the change', 'Say what you did and why.', 'git commit -m "Stop tracking .env and ignore it"', '2 files changed. The old key is still in the history, but it opens nothing any more, because you replaced it.', { ok: (m) => { const r = m.repos.get('/srv/mailer')!; const t = r.commits.get(r.branches['main']!)!.tree; return !('.env' in t) && /\.env/.test(t['.gitignore'] ?? ''); } }),
    ],
  },
  'night-incident': {
    story: 'It is 03:12 and the shop is down. Three small things are broken, one behind the other. You follow the request, fix one thing, and look again. At the end you write down what happened.',
    words: ['status code', 'service', 'port', 'permissions', 'log'],
    steps: [
      s('See what the customer sees', 'Start at the front door.', 'curl -i http://localhost/', '502, and it says that port 3001 refused the connection. The proxy in front works. The program behind it does not.', { also: /^curl .*localhost/ }),
      s('List the services that failed', 'Which program is down?', 'systemctl --failed', 'storefront-api failed. That is your first target.'),
      s('Read why it failed', 'The last five lines are enough.', 'journalctl -u storefront-api -n 5', 'No space left on device. The disk is full.', { also: /^systemctl status storefront-api/ }),
      s('Check the disk', 'Make sure that this is true.', 'df -h', '100% on the main disk. First problem found.'),
      s('Find the big file', 'Look for files larger than 1 GB.', 'sudo find /var -size +1G', 'trace.log, a diary that grew without limit.'),
      s('Empty it', 'Emptying frees the space at once.', 'sudo truncate -s 0 /var/log/storefront/trace.log', 'The disk has space again.', { ok: (m) => m.used() / m.disk.size < 0.8 }),
      s('Try to start the program', 'You fixed one cause. See whether that was all.', 'sudo systemctl restart storefront-api', 'It fails again. That is normal in an incident. Read the new message.'),
      s('Read the new message', 'Do not guess. Look again.', 'journalctl -u storefront-api -n 4', 'A different error: cannot read tls.key, Permission denied. Second problem found.', { also: /^systemctl status storefront-api/ }),
      s('Give the key file to the right group', 'The program runs as storefront.', 'sudo chown root:storefront /etc/storefront/tls.key', 'Owner root, group storefront.', { ok: group('/etc/storefront/tls.key', 'storefront') }),
      s('Let the group read it', 'The group may read, and everyone else gets nothing. It is a secret key.', 'sudo chmod 640 /etc/storefront/tls.key', 'The program can read its key, and strangers cannot.', { ok: mode('/etc/storefront/tls.key', 0o640) }),
      s('Start the program again', 'Two causes are fixed.', 'sudo systemctl restart storefront-api', 'No message this time. It runs.', { ok: running('storefront-api') }),
      s('Compare the two ports', 'The 502 in step 1 named port 3001. Show both settings files.', 'cat /etc/storefront/app.conf /etc/edge/edge.conf', 'The program uses port 3000, but the proxy knocks at 3001. Third problem found.'),
      s('Correct the port of the proxy', 'sed replaces the number in the file.', "sudo sed -i 's/:3001/:3000/' /etc/edge/edge.conf", 'The file is right. The proxy does not know yet.', { parts: [['sed -i', 'change the file'], ['s/:3001/:3000/', 'swap the first for the second']], ok: has('/etc/edge/edge.conf', /:3000/) }),
      s('Start the proxy again', 'It reads the file when it starts.', 'sudo systemctl restart edge-proxy', 'No message means it started.', { ok: (m) => { const r = m.http('localhost', 80, '/'); return typeof r !== 'string' && r.status === 200; } }),
      s('Check the front door', 'The same question as in step 1.', 'curl -i http://localhost/', '200 OK. The shop is open again. One thing is left.', { also: /^curl .*localhost/ }),
      s('Write down what happened', 'In the morning the team reads this. Say the cause, the fix, and how to prevent it.', 'nano ~/incident.md', 'A short and honest report without blame. The incident is closed.', {
        file: { path: '/home/ops/incident.md', text: '# Storefront outage, 16 December 2026\n\n## Cause\nTrace logging filled the disk. The key file and the proxy port were also wrong, so a restart could not recover.\n\n## Fix\nEmptied the trace log, gave the storefront group read access to the key, and corrected the port.\n\n## Prevention\nAlert at 80% disk use, rotate logs, and keep both configuration files in Git.\n' },
        ok: (m) => { const t = m.read('/home/ops/incident.md'); return /cause/i.test(t) && /fix/i.test(t) && /prevention/i.test(t) && t.length > 120; },
      }),
    ],
  },
};
