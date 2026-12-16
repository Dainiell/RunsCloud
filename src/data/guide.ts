/**
 * The command guide. Each entry says what a command does, when you need it at work, and shows a before and after picture.
 * The demo lines run on the practice server at build time, so their output is never typed by hand.
 */
import type { Icon, Panel } from './pictures';

export type Entry = {
  id: string;
  name: string;
  group: string;
  what: string;
  /** A real situation at work. */
  work: string;
  from: Panel;
  by: string;
  to: Panel;
  demo: [command: string, caption: string][];
  source: string;
};

type P = [icon: Icon, title: string, ...lines: string[]];
const panel = ([icon, title, ...lines]: P): Panel => ({ icon, title, lines });
const man = (n: string, s = 1) => `https://man7.org/linux/man-pages/man${s}/${n}.${s}.html`;
const bash = 'https://www.gnu.org/software/bash/manual/bash.html';
const gitDoc = (n: string) => `https://git-scm.com/docs/git-${n}`;
const e = (group: string, id: string, name: string, what: string, work: string, from: P, by: string, to: P, demo: Entry['demo'], source: string): Entry => ({ group, id, name, what, work, from: panel(from), by, to: panel(to), demo, source });

const A = 'Find your way';
const B = 'Read and search';
const C = 'Change files';
const D = 'People and access';
const E = 'Programs and services';
const F = 'Disk space';
const G = 'Network';
const H = 'Scripts';
const I = 'Git and releases';
const J = 'Backups and secrets';

/* Panel lines may start with a mark: ! important, + new, - removed, ~ background. */
export const guide: Entry[] = [
  e(A, 'cd-pwd', 'cd and pwd', 'cd moves you into a folder. pwd prints where you are now.', 'You sign in to a server at night and run a delete command. One look at pwd tells you whether you are in the test folder or the live one.',
    ['folder', 'You are in /home/ops', '!/home/ops', '~/srv/reports', '~/var/log'], 'cd /srv/reports', ['folder', 'You are in /srv/reports', '~/home/ops', '!/srv/reports', '~/var/log'],
    [['pwd', 'You start in your home folder.'], ['cd /srv/reports', 'Move to the reports folder. No message means it worked.'], ['pwd', 'Check the new place before you do anything else.']], man('pwd')),
  e(A, 'ls', 'ls', 'ls lists what is in a folder. With -la it also shows hidden files, sizes, owners and permissions.', 'A program cannot read its settings. ls -l shows in one line who owns the file and who may open it.',
    ['folder', 'A closed folder', '~What is inside?'], 'ls -la', ['folder', 'Its contents', '.draft  ~hidden', 'november.csv', 'december.csv'],
    [['ls /srv/reports', 'Names only.'], ['ls -la /srv/reports', 'Now you see the hidden file, the owner, the size and the date.']], man('ls')),
  e(A, 'find', 'find', 'find searches a folder and everything below it, by name, size or age.', 'A colleague says the settings are "somewhere under /etc". find gives you the exact path in seconds.',
    ['folder', 'Thousands of files', '~/etc/hosts', '~/etc/shop/shop.conf', '~/etc/ssh/sshd_config'], 'find /etc -name "shop*"', ['file', 'Only the matches', '!/etc/shop', '!/etc/shop/shop.conf'],
    [['find /etc -name "shop*"', 'Search by name. The star matches any text.'], ['sudo find /var -size +1G', 'Search by size. This finds what fills a disk.']], man('find')),

  e(B, 'cat', 'cat', 'cat prints a whole file to the screen.', 'Before you change a setting, you read the file to see what is there now.',
    ['file', 'shop.conf', '~closed'], 'cat shop.conf', ['file', 'shop.conf', 'port=8080', 'log_level=info'],
    [['cat /etc/shop/shop.conf', 'Good for short files. For long ones, use head or tail.']], man('cat')),
  e(B, 'head-tail', 'head and tail', 'head shows the first lines of a file. tail shows the last ones.', 'A log has two million lines. The newest errors are at the end, so you look at the last 20 lines.',
    ['file', 'A very long log', 'line 1', '~line 2', '~...', 'line 2,000,000'], 'tail -2 access.log', ['file', 'The last lines', '~...', '!line 1,999,999', '!line 2,000,000'],
    [['head -2 /var/log/shop/access.log', 'The first lines show you the format.'], ['tail -2 /var/log/shop/access.log', 'The last lines show you what happened most recently.']], man('tail')),
  e(B, 'wc', 'wc', 'wc counts the lines, words and letters of a file. With -l it counts only lines.', 'Somebody asks how many errors there were today. You count the lines in seconds, without reading one.',
    ['file', 'A file', '10.0.0.9 GET /home', '10.0.0.7 GET /cart', '10.0.0.9 POST /pay'], 'wc -l', ['file', 'Its length', '+3 lines'],
    [['wc -l /var/log/shop/access.log', 'One line for each request, so this is the number of requests.'], ['grep 500 /var/log/shop/access.log | wc -l', 'Count only the failed ones.']], man('wc')),
  e(B, 'grep', 'grep', 'grep keeps only the lines that contain a word or a pattern.', 'A customer says their payment failed. You search a huge log for that one order.',
    ['file', 'access.log', '~GET /home 200', '!POST /pay 500', '~GET /cart 200', '!POST /pay 500'], 'grep 500', ['file', 'Only the failures', '!POST /pay 500', '!POST /pay 500'],
    [['grep 500 /var/log/shop/access.log', 'Only lines with 500, the code for a server error.'], ['grep -c 500 /var/log/shop/access.log', '-c counts them.'], ['grep -n port /etc/shop/shop.conf', '-n adds the line number, so you can jump there in an editor.']], man('grep')),
  e(B, 'pipe', 'The pipe |', 'The pipe sends the output of one command into the next one. Small tools become one bigger tool.', 'Your manager asks how many payment errors there were today. Two small commands answer it without a spreadsheet.',
    ['file', 'All requests', 'GET /home 200', 'POST /pay 500', 'GET /cart 200'], 'grep /pay | grep 500', ['file', 'After both filters', '!POST /pay 500'],
    [['cat /var/log/shop/access.log', 'Everything.'], ['cat /var/log/shop/access.log | grep /pay', 'Only payments.'], ['cat /var/log/shop/access.log | grep /pay | grep -c 500', 'Only failed payments, counted.']], bash + '#Pipelines'),
  e(B, 'sort-uniq', 'sort and uniq', 'sort puts equal lines next to each other. uniq -c then counts each group.', 'A site is slow and you want to know which address sends the most requests. This gives you a ranking.',
    ['file', 'Addresses', '10.0.0.9', '10.0.0.7', '10.0.0.9', '10.0.0.9'], 'sort | uniq -c | sort -rn', ['file', 'A ranking', '!3  10.0.0.9', '1  10.0.0.7'],
    [["cut -d' ' -f1 /var/log/shop/access.log", 'Take the address from each line.'], ["cut -d' ' -f1 /var/log/shop/access.log | sort | uniq -c | sort -rn", 'Group, count, and put the largest number first.']], man('uniq')),
  e(B, 'cut-awk', 'cut and awk', 'Both take one column out of each line. cut is simple. awk can also test a value first.', 'You need only the paths that failed, not the full log lines.',
    ['file', 'Full lines', '10.0.0.9 POST !/pay 500', '10.0.0.7 GET /home 200'], "awk '$4 == 500 {print $3}'", ['file', 'One column', '!/pay'],
    [["awk '{print $3}' /var/log/shop/access.log", 'Print the third column of every line.'], ["awk '$4 == 500 {print $3}' /var/log/shop/access.log", 'Only when the fourth column is 500.']], man('awk', 1).replace('awk.1', 'gawk.1')),
  e(B, 'diff', 'diff', 'diff compares two files and shows only the lines that differ.', 'It works in staging but not in production. diff shows you the difference between the two settings files at once.',
    ['file', 'Two similar files', 'port=8080', '!log_level=debug', '!log_level=info'], 'diff staging.conf shop.conf', ['file', 'Only the difference', '-log_level=debug', '+log_level=info'],
    [['diff /srv/staging/shop.conf /etc/shop/shop.conf', 'Lines with < are in the first file. Lines with > are in the second.']], man('diff')),

  e(C, 'mkdir', 'mkdir', 'mkdir creates a folder. With -p it creates every missing folder on the way.', 'A backup script needs a folder for today. With -p, the script also works when the folder already exists.',
    ['folder', '/srv', '~reports'], 'mkdir -p ~/archive/2026/12', ['folder', '/home/ops', '+archive', '+archive/2026', '+archive/2026/12'],
    [['mkdir -p ~/archive/2026/12', 'Three folders in one command.'], ['find ~/archive', 'All of them are there.']], man('mkdir')),
  e(C, 'cp', 'cp', 'cp makes a copy. The original stays where it is.', 'You copy a settings file before you change it. If your change breaks the service, you are back in ten seconds.',
    ['file', 'Before', 'shop.conf'], 'cp shop.conf shop.conf.bak', ['file', 'After', 'shop.conf', '+shop.conf.bak'],
    [['sudo cp /etc/shop/shop.conf /etc/shop/shop.conf.bak', 'Make the safety copy.'], ['ls /etc/shop', 'Both files exist now.']], man('cp')),
  e(C, 'mv', 'mv', 'mv moves a file, or gives it a new name. No copy stays behind.', 'Finished reports go into an archive folder, so the next job reads only new ones.',
    ['folder', '/srv/reports', '!november.csv', 'december.csv'], 'mv november.csv /srv/old/', ['folder', 'After', '-reports/november.csv', '+old/november.csv', 'reports/december.csv'],
    [['ls /srv/reports', 'Two reports.'], ['mv /srv/reports/november.csv /srv/old/', 'Move one of them.'], ['ls /srv/reports /srv/old', 'It left the first folder and arrived in the second.']], man('mv')),
  e(C, 'rm', 'rm', 'rm deletes a file for good. The command line has no recycle bin.', 'Old temporary files fill a folder. You list them first, read the list, and then delete exactly those.',
    ['folder', 'Before', 'december.csv', '!upload.tmp'], 'rm upload.tmp', ['folder', 'After', 'december.csv', '-upload.tmp'],
    [['find /srv/old -name "*.tmp"', 'Look first. Nothing is deleted yet.'], ['rm /srv/old/upload.tmp', 'Delete exactly that file.'], ['ls /srv/old', 'It is gone.']], man('rm')),
  e(C, 'redirect', '> and >>', '> writes output into a file and replaces what was there. >> adds it at the end.', 'During an incident you collect evidence in one file. With >> each command adds to it. One wrong > would erase everything.',
    ['file', 'notes.txt', '10:02 alert'], 'echo "10:05 restarted" >> notes.txt', ['file', 'notes.txt', '10:02 alert', '+10:05 restarted'],
    [['echo "10:02 alert" > ~/notes.txt', 'One > creates or replaces the file.'], ['echo "10:05 restarted" >> ~/notes.txt', 'Two >> add a line.'], ['cat ~/notes.txt', 'Both lines are there.']], bash + '#Redirections'),
  e(C, 'sed', 'sed', 'sed replaces text inside a file without opening an editor.', 'The database moved to a new address. One command changes the setting, and you can run the same command on 50 servers.',
    ['file', 'shop.conf', '!port=8080', 'log_level=info'], "sed -i 's/8080/9090/'", ['file', 'shop.conf', '-port=8080', '+port=9090', 'log_level=info'],
    [["sed 's/info/warning/' /etc/shop/shop.conf", 'Without -i it only shows the result. The file does not change.'], ["sudo sed -i 's/info/warning/' /etc/shop/shop.conf", 'With -i it changes the file.'], ['grep log_level /etc/shop/shop.conf', 'Check the result.']], man('sed')),
  e(C, 'nano', 'nano', 'nano opens a file in a simple editor inside the terminal.', 'You sign in to a server that has no desktop. An editor in the terminal is the only way to write a new settings file by hand.',
    ['file', 'Closed file', '~notes.txt'], 'nano notes.txt', ['file', 'Open in the editor', '!type here', '~save, then close'],
    [['cat ~/hosts.txt', 'Read the file first. In a mission, nano FILE then opens an editor with Save and Close buttons.'], ['echo app-4 >> ~/hosts.txt', 'This replay cannot show the editor, so here the new line is added with a command.'], ['cat ~/hosts.txt', 'After every edit, read the file once to check it.']], 'https://www.nano-editor.org/docs.php'),
  e(C, 'ln', 'ln -s and readlink', 'A symbolic link is a signpost to another file or folder. readlink shows where it points.', 'A server keeps three versions of an app. The link "current" points to one of them, so a release or a way back is one quick step.',
    ['link', 'current', '!current → v1', '~v1', '~v2'], 'ln -sfn /srv/app/v2 current', ['link', 'current', '!current → v2', '~v1', '~v2'],
    [['readlink /srv/app/current', 'It points to v1.'], ['sudo ln -sfn /srv/app/v2 /srv/app/current', 'Point it to v2.'], ['readlink /srv/app/current', 'v1 is still on disk, so you can go back.']], man('ln')),

  e(D, 'sudo', 'sudo', 'sudo runs one command as the administrator, or as another account with -u.', 'You work with a normal account all day. Only the one command that needs more power gets it, and the server records who ran it.',
    ['person', 'ops, a normal account', '-read the private key'], 'sudo', ['key', 'One command as root', '+read the private key', '~written to the log'],
    [['cat /etc/shop/secret.key', 'Your own account may not read it.'], ['sudo cat /etc/shop/secret.key', 'root may.'], ['whoami', 'You are still ops. Only that one command had more rights.']], man('sudo', 8)),
  e(D, 'chmod', 'chmod', 'chmod sets who may read, write or run a file. In 640, the owner gets 6, the group 4 and everyone else 0. Read is 4, write is 2, run is 1.', 'A password file is readable by every account. chmod 640 closes it for strangers and keeps the service working.',
    ['lock', 'Mode 644', 'owner: read, write', 'group: read', '!everyone: read'], 'chmod 640', ['lock', 'Mode 640', 'owner: read, write', 'group: read', '+everyone: nothing'],
    [['ls -l /etc/shop/shop.conf', 'The last r means that everyone can read it.'], ['sudo chmod 640 /etc/shop/shop.conf', 'Close it for everyone else.'], ['ls -l /etc/shop/shop.conf', 'The last three characters are dashes now: no rights.']], man('chmod')),
  e(D, 'chown', 'chown', 'chown changes the owner and the group of a file.', 'You restore a file with sudo and the service still fails, because the file now belongs to root. chown gives it back.',
    ['person', 'Belongs to root', '!root:root shop.conf', '-shop can read it'], 'chown root:shop', ['person', 'Shared with a group', '!root:shop shop.conf', '+shop can read it'],
    [['ls -l /etc/shop/secret.key', 'Owner root, group root.'], ['sudo chown root:shop /etc/shop/secret.key', 'Owner stays root. The group becomes shop.'], ['ls -l /etc/shop/secret.key', 'Now the mode for the group decides what shop may do.']], man('chown')),
  e(D, 'whoami', 'whoami', 'whoami tells you which account you are using now.', 'You have several windows open. Before you change something, you check whether this one is you or the administrator.',
    ['person', 'You', '!which account is this?'], 'whoami', ['person', 'The answer', '+ops'],
    [['whoami', 'You work as ops.'], ['sudo whoami', 'With sudo, this one command runs as root.'], ['whoami', 'After it, you are ops again.']], man('whoami')),
  e(D, 'id-usermod', 'id, usermod and gpasswd', 'id shows an account and its groups. usermod changes the account. gpasswd -d takes it out of a group.', 'Someone leaves the company on Friday. You lock the account and remove its administrator group the same day.',
    ['person', 'mia', 'can sign in', '!group: sudo'], 'usermod -L, gpasswd -d', ['lock', 'mia', '-password login', '-group: sudo'],
    [['id mia', 'mia is in the sudo group, so mia can do everything.'], ['sudo gpasswd -d mia sudo', 'Take away the administrator rights.'], ['sudo usermod -L mia', 'Lock the password.'], ['id mia', 'The group is gone. Check SSH keys too, because they still work.']], man('usermod', 8)),
  e(D, 'useradd', 'useradd', 'useradd creates an account. -m adds a home folder, -s sets the shell and -G adds groups.', 'A new colleague starts on Monday. Everybody gets their own account, so the log shows who did what.',
    ['person', 'Accounts', 'ops', 'mia'], 'useradd -m -G platform noor', ['person', 'Accounts', 'ops', 'mia', '+noor (group platform)'],
    [['sudo useradd -m -s /bin/bash -G platform noor', 'Create the account with a home folder and a group.'], ['id noor', 'Check the groups.']], man('useradd', 8)),
  e(D, 'sshd', 'sshd -T and sshd -t', 'sshd -T prints the settings that SSH really uses. sshd -t checks the file for mistakes.', 'You turn off password login on a remote server. One typing mistake could lock you out, so you test the file before you apply it.',
    ['file', 'sshd_config', '!PasswordAuthentication yes'], 'edit, then sshd -t', ['lock', 'Checked and applied', '+PasswordAuthentication no', '~keys only'],
    [['sudo sshd -T | grep passwordauthentication', 'The setting that is active in the file now.'], ["sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config", 'Change it.'], ['sudo sshd -t', 'No message means that the file is valid.'], ['sudo sshd -T | grep passwordauthentication', 'Confirm the new value. Then reload SSH.']], man('sshd', 8)),

  e(E, 'ps', 'ps and pgrep', 'ps lists running programs, with their number (PID) and the account that runs them. pgrep finds one by name.', 'The server is slow and nobody knows what runs on it. ps shows every program and who started it.',
    ['gear', 'A busy server', '~What is running?'], 'ps aux', ['gear', 'Every program', 'root  801  sshd', '!shop  2100  shop-api'],
    [['ps aux', 'USER is the account. PID is the number that you use to stop it.'], ['pgrep -af shop', 'Find it by name, with the full command.']], man('ps')),
  e(E, 'kill', 'kill', 'kill asks a program to stop, so it can finish and clean up. kill -9 ends it at once, without cleanup.', 'A forgotten test server blocks a port. You ask it to stop. You use force only when asking does not work.',
    ['gear', 'Running', 'shop-api', '!old test server'], 'kill PID', ['gear', 'Running', 'shop-api', '-old test server'],
    [['pgrep -af http.server', 'Find the number first and read the full command.'], ['sudo kill $(pgrep -f http.server)', 'Ask it to stop.'], ['pgrep -af http.server', 'No output: it is gone.']], man('kill')),
  e(E, 'systemctl-status', 'systemctl status', 'It shows whether a service runs, since when, and its last log lines.', 'An alert says the shop is down. This is the first command that most engineers type.',
    ['service', 'shop-api', '~Is it running?'], 'systemctl status shop-api', ['service', 'shop-api', '!active (running)', 'since 09:12', 'last log lines'],
    [['systemctl status shop-api', 'Look at the Active line first, then at the log lines below it.'], ['systemctl --failed', 'Lists only the services that failed.']], man('systemctl')),
  e(E, 'systemctl-restart', 'systemctl start, stop and restart', 'These start a service, stop it, or do both one after the other.', 'You corrected a setting. The running program still uses the old one until you restart it.',
    ['service', 'Runs with old settings', 'log_level=info'], 'systemctl restart', ['service', 'Runs with new settings', '+log_level=warning'],
    [["sudo sed -i 's/info/warning/' /etc/shop/shop.conf", 'Change the file. The service does not notice.'], ['sudo systemctl restart shop-api', 'Start it again.'], ['journalctl -u shop-api -n 3', 'The log shows the new setting.']], man('systemctl')),
  e(E, 'systemctl-enable', 'systemctl enable', 'enable makes a service start when the server starts. With --now it also starts at once.', 'The server restarts after an update at 03:00 and the shop stays offline until somebody wakes up. The service was started but never enabled.',
    ['server', 'After a restart', '-shop-api'], 'systemctl enable --now', ['server', 'After a restart', '+shop-api runs'],
    [['sudo systemctl disable shop-api', 'For this example, turn it off first.'], ['systemctl is-enabled shop-api', 'It would not start after a restart.'], ['sudo systemctl enable --now shop-api', 'Turn it on for now and for every start.'], ['systemctl is-enabled shop-api', 'Safe.']], man('systemctl')),
  e(E, 'reload', 'systemctl reload', 'reload makes a running service read its settings again. It does not stop, so nobody is disconnected.', 'You change one route in the web server at noon. Thousands of people are on the site and must not notice.',
    ['service', 'Restart', '-open connections', 'new settings'], 'reload instead', ['service', 'Reload', '+open connections stay', 'new settings'],
    [['sudo nginx -t', 'Check the file first.'], ['sudo systemctl reload nginx', 'Apply it without a stop.'], ['curl -i http://localhost/', 'The site answers as before.']], man('systemctl')),
  e(E, 'journalctl', 'journalctl', 'journalctl reads the log of a service. -u picks the service, -n the number of lines, -p err only the errors.', 'A service failed overnight. The log tells you the exact reason, so you do not have to guess.',
    ['file', 'All logs', '~sshd: login', '!shop-api: cannot read key', '~cron: started'], 'journalctl -u shop-api', ['file', 'One service', '!shop-api: cannot read key'],
    [['journalctl -u shop-api -n 3', 'The last three lines of one service.'], ['journalctl -p err', 'Errors from every service.']], man('journalctl')),
  e(E, 'unit-file', 'Unit files and daemon-reload', 'A unit file tells systemd which program to run, as which account. daemon-reload makes systemd read new or changed files.', 'A colleague starts a program by hand in a terminal. It dies when they sign out. As a service it keeps running and starts again after a fault.',
    ['person', 'Started by hand', '-survives sign-out', '-starts after a restart'], 'a .service file', ['service', 'A real service', '+survives sign-out', '+starts after a restart'],
    [['systemctl cat shop-api', 'ExecStart is the program. User is the account that runs it.'], ['sudo systemctl daemon-reload', 'Run this after every change to a unit file.']], man('systemd.service', 5)),
  e(E, 'timer', 'systemd timers', 'A timer starts a service at fixed times. OnCalendar sets the time. Persistent=true runs a missed job later.', 'The database must be saved every night at 02:00, also when nobody remembers it.',
    ['clock', 'A timer file', 'OnCalendar=*-*-* 02:00:00', 'Persistent=true'], 'every day at 02:00', ['service', 'Starts a service', '+backup.service runs', '~then it ends'],
    [['systemctl cat nightly.timer', 'The timer holds the time. The service with the same name does the work.'], ['systemctl list-timers', 'Shows when each timer runs next.']], man('systemd.timer', 5)),

  e(F, 'df', 'df', 'df -h shows how full each disk is.', 'A service fails with a strange error. The disk is full, so it cannot write. Checking takes two seconds.',
    ['disk', 'Disk', '~How full is it?'], 'df -h', ['disk', 'Disk', '=67', '!67% used'],
    [['df -h', 'Look at Use%. Above 80%, start to look for the cause.']], man('df')),
  e(F, 'du', 'du', 'du shows how much space a folder uses. With -d 1 it lists each folder one level down.', 'df tells you that the disk is full. du tells you which folder did it.',
    ['disk', 'A full disk', '=67', '~Which folder?'], 'du -h -d 1 /var', ['folder', 'Each folder', '!15G  /var/log', '4.0K  /var/lib'],
    [['sudo du -h -d 1 /var', 'One folder is far larger than the rest.'], ['sudo du -h -d 1 /var/log', 'Go one level deeper until you find it.']], man('du')),
  e(F, 'truncate', 'truncate', 'truncate -s 0 empties a file but keeps it in place.', 'A program writes into a huge log. If you delete the file, the program still holds it and no space is freed. Emptying it works at once.',
    ['disk', 'trace.log', '=67', '!14 GB, in use'], 'truncate -s 0 trace.log', ['disk', 'trace.log', '=21', '+0 bytes, still in use'],
    [['df -h', 'Before.'], ['sudo truncate -s 0 /var/log/shop/trace.log', 'Empty the log. Save what you need from it first.'], ['df -h', 'The space is free and the service kept running.']], man('truncate')),
  e(F, 'lsof', 'lsof +L1', 'It lists files that were deleted but are still open in a program. They still use disk space.', 'You deleted a 14 GB log and the disk is still full. This shows which program holds it.',
    ['disk', 'Deleted, not free', '-trace.log', '=67'], 'lsof +L1', ['gear', 'Who holds it', '!shop-api, 14 GB', '~restart it to free the space'],
    [['sudo rm /var/log/shop/trace.log', 'Delete the log while the program uses it.'], ['df -h', 'Nothing changed.'], ['sudo lsof +L1', 'shop-api still holds the deleted file.'], ['sudo systemctl restart shop-api', 'A restart lets it go.'], ['df -h', 'Now the space is free.']], man('lsof', 8)),

  e(G, 'ss', 'ss', 'ss -tlnp lists the ports that wait for connections, and the program behind each one.', 'Two programs want port 8080 and the second one cannot start. ss shows who has it.',
    ['port', 'Ports on a server', '~22 ?', '~8080 ?'], 'ss -tlnp', ['port', 'Who listens', '22  sshd', '!8080  shop-api'],
    [['sudo ss -tlnp', '0.0.0.0 accepts other machines. 127.0.0.1 accepts only this one.']], man('ss', 8)),
  e(G, 'curl', 'curl', 'curl requests a web address from the terminal. -i also shows the status code.', 'A user says the site is broken. You ask the server directly, without a browser, and see 200, 404 or 502.',
    ['person', 'You', 'GET /health'], 'curl -i', ['globe', 'The answer', '!HTTP/1.1 200 OK', '{"status":"ok"}'],
    [['curl -i http://localhost:8080/health', '200 means that the service works.'], ['curl -i http://localhost:8080/nope', '404 means that the server runs, but has no such page.'], ['curl http://localhost:9999/', 'Refused means that nothing listens on that port.']], man('curl')),
  e(G, 'dig', 'dig and getent', 'dig asks DNS for the address behind a name. getent shows the address that programs on this server really use, including /etc/hosts.', 'The database moved, but one server still connects to the old address. An old line in /etc/hosts wins over DNS.',
    ['globe', 'A name', 'db.internal.example'], 'DNS', ['server', 'An address', '!10.20.2.5'],
    [['dig +short db.internal.example', 'What DNS says.'], ['getent hosts db.internal.example', 'What this server uses. When the two differ, look in /etc/hosts.'], ['cat /etc/hosts', 'Names set by hand on this server.']], man('getent')),
  e(G, 'nginx', 'nginx -t', 'nginx receives requests and passes them to the right program. nginx -t checks its files before you use them.', 'One missing semicolon in the file could take every site on that server offline.',
    ['file', 'shop.conf', '!proxy_pass http://127.0.0.1:8080;'], 'nginx -t', ['service', 'Checked', '+syntax is ok', '+test is successful'],
    [['cat /etc/nginx/conf.d/shop.conf', 'Requests to port 80 go to the program on port 8080.'], ['sudo nginx -t', 'Safe to reload.']], 'https://nginx.org/en/docs/switches.html'),

  e(H, 'script', 'A Bash script', 'A script is a file with commands that run in order. #!/bin/bash says which program reads it. for repeats a step for each item.', 'You check 20 servers every morning by hand. A script does it in seconds, the same way every time.',
    ['person', 'By hand', 'check app-1', 'check app-2', '~... and 18 more'], 'one script', ['file', 'check.sh', 'for h in $(cat hosts.txt); do', '  echo "check $h"', 'done'],
    [['cat ~/hosts.txt', 'The list of servers.'], ['for h in $(cat ~/hosts.txt); do echo "checking $h"; done', 'The loop runs once for each line.'], ["printf '#!/bin/bash\\nfor h in $(cat ~/hosts.txt); do echo \"checking $h\"; done\\n' > ~/check.sh", 'Save it as a script.'], ['chmod +x ~/check.sh', 'Allow it to run.'], ['~/check.sh', 'Run it whenever you like.']], bash),
  e(H, 'exit-code', 'Exit codes and if', 'Every command ends with a number. 0 means success and anything else means failure. if uses that number.', 'A pipeline releases your app only when the test ends with 0. It cannot read your messages, only the number.',
    ['gear', 'A command ends', '0', '!22'], 'if', ['branch', 'Two ways on', '+0: release', '-other: stop'],
    [['curl -fs http://localhost:8080/health', '-f makes curl fail on an error page.'], ['echo $?', '0: it worked.'], ['curl -fs http://localhost:8080/nope', 'This page does not exist.'], ['echo $?', 'Not 0: it failed.'], ['if curl -fs http://localhost:8080/health > /dev/null; then echo release; else echo stop; fi', 'The script decides by itself.']], bash + '#Exit-Status'),
  e(H, 'variables', 'Variables and $( )', 'A variable keeps a value under a name. $(command) puts the output of a command there. $1 is the first word after the script name.', 'A release script must know which version ran before, or it cannot go back. It saves that in a variable first.',
    ['link', 'current', '/srv/app/v1'], 'old=$(readlink current)', ['file', 'Kept for later', '!old = /srv/app/v1'],
    [['old=$(readlink /srv/app/current)', 'Save the result. Nothing is printed.'], ['echo "before: $old"', 'Use it later with a dollar sign.']], bash + '#Command-Substitution'),

  e(I, 'git-status', 'git status and git diff', 'git status shows which files you changed. git diff shows the changed lines.', 'Before you save your work for the team, you read it once more. You often find a leftover test line.',
    ['file', 'Your folder', '~What did I change?'], 'git diff', ['file', 'The exact lines', '-Open Monday', '+Open every day'],
    [['cd ~/site', 'Go into the project folder.'], ['echo "Open every day" > hours.txt', 'Change a file.'], ['git status', 'One file is modified.'], ['git diff', 'Minus is old. Plus is new.']], gitDoc('diff')),
  e(I, 'git-branch', 'git switch and branches', 'A branch is your own line of changes. git switch -c creates one and moves you to it.', 'You try a new layout while the team keeps working. Nothing that you do reaches the live version until it is reviewed.',
    ['branch', 'One line', 'main: A, B'], 'git switch -c new-hours', ['branch', 'Two lines', 'main: A, B', '+new-hours: A, B, C'],
    [['cd ~/site', 'Go into the project folder.'], ['git switch -c new-hours', 'Create a branch and move to it.'], ['git branch', 'The star marks where you are.']], gitDoc('switch')),
  e(I, 'git-commit', 'git add and git commit', 'git add picks the changes. git commit saves them with a message that says why.', 'In six months somebody asks why a setting changed. The message answers it when you are on holiday.',
    ['file', 'Picked changes', '!hours.txt'], 'git commit -m "..."', ['branch', 'Saved in the history', '+Update the opening hours', '~Add the site'],
    [['cd ~/site', 'Go into the project folder.'], ['echo "Open every day" > hours.txt', 'Change a file.'], ['git add hours.txt', 'Pick it.'], ['git commit -m "Update the opening hours"', 'Save it with a reason.']], gitDoc('commit')),
  e(I, 'git-log', 'git log and git show', 'git log lists the saved changes. git show prints one of them in full.', 'Something broke at 14:10. You look at what was changed at 14:05, and by whom.',
    ['branch', 'The history', '~5 changes today'], 'git log --oneline', ['branch', 'One line for each', '!a1f3 Move the contact page', 'c9d2 Add the site'],
    [['cd ~/site', 'Go into the project folder.'], ['git log --oneline', 'Newest first. The short code names the commit.'], ['git show HEAD', 'HEAD is the newest commit.']], gitDoc('log')),
  e(I, 'git-revert', 'git revert', 'git revert undoes one old change by adding a new one that does the opposite. Nothing is deleted from the history.', 'A release breaks payments. You undo that one change in a minute and keep everything else that shipped today.',
    ['branch', 'main', 'Add the site', '!Move the contact page'], 'git revert HEAD', ['branch', 'main', 'Add the site', 'Move the contact page', '+Revert "Move the contact page"'],
    [['cd ~/site', 'Go into the project folder.'], ['cat contact.txt', 'The change that we want to undo.'], ['git revert --no-edit HEAD', 'Add the opposite change.'], ['cat contact.txt', 'The old text is back.'], ['git log --oneline', 'All steps are still visible.']], gitDoc('revert')),
  e(I, 'git-push', 'git push', 'git push sends your commits to the shared repository.', 'Your fix is on your own machine. The pipeline and your colleagues see it only after you push.',
    ['person', 'Your copy', '!1 new commit'], 'git push', ['globe', 'Shared repository', '+1 new commit', '~the pipeline starts'],
    [['cd ~/site', 'Go into the project folder.'], ['git revert --no-edit HEAD', 'Make a commit.'], ['git status', 'You are ahead of origin.'], ['git push', 'Now the team has it.']], gitDoc('push')),
  e(I, 'gitignore', '.gitignore and git rm --cached', '.gitignore lists files that Git must not save. git rm --cached stops tracking a file but leaves it on your disk.', 'A settings file with a password must stay on your machine and never reach the shared repository.',
    ['branch', 'In Git', 'app.py', '!.env (password)'], '.gitignore', ['branch', 'In Git', 'app.py', '-.env', '+.gitignore'],
    [['cd ~/site', 'Go into the project folder.'], ['echo "password=x" > .env', 'A private file appears.'], ['git status', 'Git offers to save it. That would be a mistake.'], ['echo ".env" >> .gitignore', 'Tell Git to ignore it.'], ['git status', 'Only .gitignore is left to save.']], 'https://git-scm.com/docs/gitignore'),

  e(J, 'sha256sum', 'sha256sum', 'It calculates a fingerprint of a file. If one letter changes, the fingerprint changes completely.', 'You need to restore a backup from last night. The fingerprint tells you whether the file is complete before you trust it.',
    ['file', 'Two backups', 'monday.db', '!tuesday.db (cut off)'], 'sha256sum -c SHA256SUMS', ['file', 'The check', '+monday.db: OK', '-tuesday.db: FAILED'],
    [['cd /srv/backup', 'Go to the backups.'], ['cat SHA256SUMS', 'Fingerprints that were taken when the files were made.'], ['sha256sum -c SHA256SUMS', 'One backup is damaged. Do not restore that one.']], man('sha256sum')),
  e(J, 'secrets', 'openssl rand and tee', 'openssl rand creates a random key that nobody can guess. sudo tee writes it into a protected file.', 'A key leaked. You create a new one without ever showing it on the screen.',
    ['key', 'The old key', '-summer2026'], 'openssl rand | sudo tee', ['key', 'The new key', '+48 random characters', '~never shown'],
    [['openssl rand -hex 24', 'Random text. Each run gives another one.'], ['openssl rand -hex 24 | sudo tee /etc/shop/new.key > /dev/null', 'Write one to a protected file without printing it.'], ['sudo wc -c /etc/shop/new.key', '48 characters and a line end.']], 'https://docs.openssl.org/3.0/man1/openssl-rand/'),
];

/** Which entry explains a command that a mission teaches. First match wins. */
const rules: [RegExp, string][] = [
  [/^wc/, 'wc'], [/^whoami/, 'whoami'], [/^echo "\$/, 'variables'],
  [/^sort -rn \| head/, 'pipe'], [/^git rm|gitignore/, 'gitignore'], [/^git (status|diff)/, 'git-status'], [/^git switch/, 'git-branch'], [/^git (add|commit)/, 'git-commit'], [/^git (log|show)/, 'git-log'], [/^git revert/, 'git-revert'], [/^git push/, 'git-push'],
  [/^openssl|sudo tee/, 'secrets'], [/^sha256sum/, 'sha256sum'],
  [/^(Type=|OnCalendar|Persistent)|list-timers/, 'timer'], [/^sudo nano .*\.service|daemon-reload|^systemctl cat/, 'unit-file'],
  [/enable/, 'systemctl-enable'], [/systemctl reload/, 'reload'], [/systemctl (start|stop|restart)/, 'systemctl-restart'], [/^systemctl/, 'systemctl-status'], [/^journalctl/, 'journalctl'],
  [/^#!|^for /, 'script'], [/^if |^exit|^echo \$\?/, 'exit-code'], [/^\$1|=\$\(/, 'variables'],
  [/sshd/, 'sshd'], [/nginx -t/, 'nginx'], [/^cat \/etc\/hosts|^dig|^getent/, 'dig'], [/^curl/, 'curl'], [/ ss /, 'ss'],
  [/^df/, 'df'], [/ du /, 'du'], [/truncate/, 'truncate'], [/lsof/, 'lsof'],
  [/kill/, 'kill'], [/^(ps|pgrep)/, 'ps'], [/useradd/, 'useradd'], [/^id\b|usermod|gpasswd/, 'id-usermod'],
  [/chmod/, 'chmod'], [/chown/, 'chown'], [/^sudo -u/, 'sudo'], [/ln -s|^readlink/, 'ln'],
  [/^sort/, 'sort-uniq'], [/awk|cut/, 'cut-awk'], [/\|/, 'pipe'], [/^(head|tail)/, 'head-tail'], [/^grep/, 'grep'], [/find/, 'find'], [/sed/, 'sed'], [/^diff/, 'diff'],
  [/>/, 'redirect'], [/^(pwd|cd)/, 'cd-pwd'], [/^ls/, 'ls'], [/^cat/, 'cat'], [/^mkdir/, 'mkdir'], [/cp /, 'cp'], [/^mv/, 'mv'], [/^rm/, 'rm'], [/nano/, 'nano'],
];
export const explain = (command: string): Entry | undefined => {
  const id = rules.find(([rx]) => rx.test(command))?.[1];
  return guide.find((g) => g.id === id);
};
