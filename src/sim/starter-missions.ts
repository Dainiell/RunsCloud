/** Short trainings that teach one skill each. A learner does these before the missions that mix several skills. */
import { active, app, get, man, unit } from './core-missions';
import { seedRepo } from './git';
import type { Guide, Step } from './guides';
import type { Machine } from './machine';
import type { Check, Mission } from './mission';
import { Shell } from './shell';

const OPS = { owner: 'ops', group: 'ops' };
const s = (doIt: string, why: string, run: string, see: string, more: Pick<Step, 'parts' | 'ok' | 'also' | 'file'> = {}): Step => ({ do: doIt, why, run, see, ...more });
const has = (path: string, rx: RegExp) => (m: Machine) => rx.test(m.read(path));
const at = (path: string) => (_: Machine, sh: Shell) => sh.cwd === path;
const there = (path: string) => (m: Machine) => !!m.get(path);
const mode = (path: string, bits: number) => (m: Machine) => m.get(path)?.mode === bits;
const script = (m: Machine, line: string) => new Shell(m).run(line);
const bash = { title: 'Bash reference manual', url: 'https://www.gnu.org/software/bash/manual/bash.html' };
const coreutils = { title: 'GNU Coreutils manual', url: 'https://www.gnu.org/software/coreutils/manual/coreutils.html' };
const gitDoc = (n: string) => ({ title: `git-${n} documentation`, url: `https://git-scm.com/docs/git-${n}` });
const check = (text: string, test: Check['test']): Check => ({ text, test });

type Starter = Mission & { guide: Guide };
const list: Starter[] = [
  {
    id: 'move-around',
    title: 'Find your way around folders',
    tier: 'beginner',
    minutes: 10,
    skills: ['linux', 'shell'],
    ticket: { from: 'Office manager', ask: 'The new door code is in a file somewhere under /srv/office/accounts. Find it and put the code in /home/ops/answer.txt.', why: 'A colleague stands in front of a locked door.' },
    learn: [['pwd', 'shows the folder you are in'], ['ls', 'lists what is in this folder'], ['cd FOLDER', 'goes into a folder'], ['cat FILE', 'shows what is in a file']],
    setup(m) {
      m.write('/srv/office/reception/opening-hours.txt', 'Monday to Friday, 08:00 to 17:00\n');
      m.write('/srv/office/kitchen/menu.txt', 'Soup\n');
      m.write('/srv/office/accounts/2025/door-code.txt', 'Old code: 1190. Do not use.\n');
      m.write('/srv/office/accounts/2026/door-code.txt', 'The door code is 4821\n');
    },
    checks: [check('answer.txt has the new door code', (m) => /\b4821\b/.test(m.read('/home/ops/answer.txt')) && !/1190/.test(m.read('/home/ops/answer.txt')))],
    hints: ['ls /srv/office shows three folders. One of them is named in the ticket.', 'Go down one folder at a time: cd, then ls, then cd again.', 'There are two years. Read the newest file with cat.'],
    solution: ['cd /srv/office/accounts/2026', 'cat door-code.txt', 'echo "4821" > ~/answer.txt'],
    lesson: 'Three commands take you anywhere: pwd tells you where you are, ls shows what is there, and cd takes you there.',
    real: 'On a real server you do this many times a day. The Tab key completes long names for you, here and on real servers.',
    interview: [
      { q: 'What is the difference between /etc and etc?', a: '/etc starts at the top of the system, so it means the same from everywhere. etc without the slash means a folder called etc inside the folder where you are now.' },
      { q: 'What does cd .. do?', a: 'It goes up one level, into the folder that contains the current one.' },
      { q: 'What does ~ mean?', a: 'Your home folder, such as /home/ops.' },
    ],
    sources: [man('pwd', 1), man('ls', 1), bash],
    guide: {
      story: 'Somebody stands in front of a locked door. The new door code is in a file on this server, inside a few folders. You walk through the folders, read the file, and write down the code.',
      words: ['command', 'folder', 'path'],
      steps: [
        s('Ask where you are', 'This is your first command. Put it in the box on the practice server and press Run.', 'pwd', 'The answer is /home/ops. This is your home folder. You always start here.', { parts: [['pwd', 'short for "print working directory": show the folder I am in']] }),
        s('Look inside the office folder', 'You can look into a folder without going there.', 'ls /srv/office', 'Three folders: accounts, kitchen and reception. The ticket says accounts.', { parts: [['ls', 'list what is inside'], ['/srv/office', 'the folder to look into']] }),
        s('Go into the accounts folder', 'cd moves you. After that, short names work, because you are already inside.', 'cd /srv/office/accounts', 'Nothing was printed, and that is good. Look at the line before the box: it now shows /srv/office/accounts.', { parts: [['cd', 'short for "change directory": go to a folder']], ok: at('/srv/office/accounts') }),
        s('Look around', 'Without a name, ls lists the folder you are in.', 'ls', 'Two folders, one for each year. You want the newest.'),
        s('Go into 2026', 'You need only the short name now, because 2026 is right here.', 'cd 2026', 'You are one level deeper.', { ok: at('/srv/office/accounts/2026') }),
        s('Read the file', 'cat shows the text of a file on the screen.', 'cat door-code.txt', 'The door code is 4821. You found it.', { parts: [['cat', 'show the text'], ['door-code.txt', 'of this file']] }),
        s('Go up one level', 'Two dots always mean "the folder above this one".', 'cd ..', 'You are back in /srv/office/accounts. This is how you walk back.', { parts: [['..', 'one level up']], ok: at('/srv/office/accounts') }),
        s('Go home', 'cd without a name brings you home from anywhere.', 'cd', 'The line shows ~ again. That sign means your home folder.', { ok: at('/home/ops') }),
        s('Write down the code', 'echo repeats a text, and > puts it into a file.', 'echo "4821" > answer.txt', 'The file answer.txt is in your home folder. Your colleague can open the door.', { parts: [['echo "4821"', 'say this text'], ['> answer.txt', 'and put it into this file']], ok: has('/home/ops/answer.txt', /4821/) }),
      ],
    },
  },
  {
    id: 'make-files',
    title: 'Create, copy, move and delete',
    tier: 'beginner',
    minutes: 10,
    skills: ['linux', 'shell'],
    ticket: { from: 'You', ask: 'In your home folder, make a folder called project. Move draft.txt into it under the name notes.txt. Make a copy called notes-backup.txt next to it. Then delete old-list.txt.', why: 'A tidy home folder saves you time every day.' },
    learn: [['mkdir NAME', 'makes a folder'], ['mv OLD NEW', 'moves or renames a file'], ['cp FILE COPY', 'makes a copy'], ['rm FILE', 'deletes a file for good']],
    setup(m) {
      m.write('/home/ops/draft.txt', 'Meeting notes\nNext meeting: 10:00\n', OPS);
      m.write('/home/ops/old-list.txt', 'milk\nbread\n', OPS);
    },
    checks: [
      check('project/notes.txt holds the meeting notes', has('/home/ops/project/notes.txt', /Next meeting: 10:00/)),
      check('project/notes-backup.txt is a copy of it', has('/home/ops/project/notes-backup.txt', /Next meeting: 10:00/)),
      check('draft.txt and old-list.txt are gone from the home folder', (m) => !m.get('/home/ops/draft.txt') && !m.get('/home/ops/old-list.txt')),
    ],
    hints: ['Make the folder first. You cannot move a file into a folder that does not exist.', 'mv moves and renames in one go: mv draft.txt project/notes.txt.', 'cp needs two names: the file, and the name of the copy.'],
    solution: ['mkdir project', 'mv draft.txt project/notes.txt', 'cp project/notes.txt project/notes-backup.txt', 'rm old-list.txt'],
    lesson: 'cp leaves the original, mv does not, and rm has no way back. Look with ls before and after.',
    real: 'Before you change a settings file on a real server, make a copy of it first. It costs one second and has saved many nights.',
    interview: [
      { q: 'How do you rename a file in Linux?', a: 'With mv. Renaming is the same as moving the file to a new name.' },
      { q: 'Can you get a file back after rm?', a: 'Not from the command line. You need a backup or a version in Git.' },
      { q: 'What does mkdir -p do?', a: 'It also creates missing folders on the way, and it does not complain when the folder exists.' },
    ],
    sources: [man('mkdir', 1), man('mv', 1), man('cp', 1), man('rm', 1)],
    guide: {
      story: 'Your home folder is a little messy. You make a folder for your project, put your notes in it, keep a copy, and delete an old list.',
      words: ['command', 'folder', 'path'],
      steps: [
        s('See what you have', 'Look first. Then change one thing at a time.', 'ls', 'Two files: draft.txt and old-list.txt.'),
        s('Make a folder', 'mkdir is short for "make directory". Directory is another word for folder.', 'mkdir project', 'No message means it worked.', { parts: [['mkdir', 'make a folder'], ['project', 'its name']], ok: there('/home/ops/project') }),
        s('Move the draft and give it a better name', 'mv takes two names: the old place and the new place.', 'mv draft.txt project/notes.txt', 'The file is now in project, and it is called notes.txt.', { parts: [['mv', 'move'], ['draft.txt', 'this file'], ['project/notes.txt', 'to this folder, with this name']], ok: there('/home/ops/project/notes.txt') }),
        s('Make a copy', 'cp works in the same way, but the original stays.', 'cp project/notes.txt project/notes-backup.txt', 'Now there are two files with the same text.', { parts: [['cp', 'copy'], ['project/notes.txt', 'this file'], ['project/notes-backup.txt', 'the name of the copy']], ok: there('/home/ops/project/notes-backup.txt') }),
        s('Look into the folder', 'Check your work before you delete anything.', 'ls project', 'notes-backup.txt and notes.txt. Both are safe.'),
        s('Delete the old list', 'There is no recycle bin here. Read the name twice, then press Run.', 'rm old-list.txt', 'It is gone for good.', { parts: [['rm', 'short for "remove"']], ok: (m) => !m.get('/home/ops/old-list.txt') }),
        s('Check your home folder', 'Finish as you started: look.', 'ls', 'Only project is left. Tidy.'),
      ],
    },
  },
  {
    id: 'read-files',
    title: 'Read short and long files',
    tier: 'beginner',
    minutes: 10,
    skills: ['linux', 'shell'],
    ticket: { from: 'Reception', ask: 'The visitor list is /srv/guestbook/visitors.txt. How many visitors are in it, and who came last? Put the number in /home/ops/count.txt and the last line in /home/ops/last.txt.', why: 'The building must know who is inside.' },
    learn: [['cat FILE', 'shows a whole file'], ['head -3 FILE', 'shows the first three lines'], ['tail -3 FILE', 'shows the last three lines'], ['wc -l FILE', 'counts the lines']],
    setup(m) {
      const names = ['Ana Cruz', 'Ben Okoro', 'Chen Li', 'Dina Haddad', 'Emil Novak', 'Fatima Ali', 'Goran Ilic'];
      m.write('/srv/guestbook/rules.txt', 'One line for each visitor.\nThe newest visitor is at the end.\n');
      m.write('/srv/guestbook/visitors.txt', Array.from({ length: 140 }, (_, i) => `${String(8 + Math.floor(i / 16)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')} ${i === 139 ? 'Rosa Lim' : names[i % 7]}`).join('\n') + '\n');
    },
    checks: [check('count.txt has the number of visitors', has('/home/ops/count.txt', /^\s*140\b/)), check('last.txt has the last visitor, and only that line', has('/home/ops/last.txt', /^\S+ Rosa Lim\s*$/))],
    hints: ['Do not use cat for a long file. tail shows the end.', 'wc -l counts lines, and each visitor has one line.', 'Put > and a file name after a command to save its answer.'],
    solution: ['wc -l /srv/guestbook/visitors.txt > ~/count.txt', 'tail -1 /srv/guestbook/visitors.txt > ~/last.txt'],
    lesson: 'cat is for short files. For long ones, look at the start with head, at the end with tail, and count with wc.',
    real: 'Logs on real servers have millions of lines. tail is often the first command in an incident, because the newest line is at the end.',
    interview: [
      { q: 'How do you see the last 50 lines of a log?', a: 'tail -50 followed by the file name. With tail -f you also see new lines as they arrive.' },
      { q: 'How do you count the lines in a file?', a: 'wc -l and the file name.' },
      { q: 'Why not open a very large log in an editor?', a: 'The editor may load all of it into memory. head, tail and grep read only what they need.' },
    ],
    sources: [man('head', 1), man('tail', 1), man('wc', 1)],
    guide: {
      story: 'Reception writes one line for each visitor. The list is long. You find out how many people came and who was the last, without reading every line.',
      words: ['command', 'path'],
      steps: [
        s('Go to the folder', 'Then you can use short names.', 'cd /srv/guestbook', 'You are in the folder with the list.', { ok: at('/srv/guestbook') }),
        s('Read the short file', 'cat shows everything. That is fine for two lines.', 'cat rules.txt', 'One line for each visitor, and the newest is at the end. Remember this.'),
        s('Count the lines of the long file', 'Find out how long a file is before you print it.', 'wc -l visitors.txt', '140 lines, so 140 visitors.', { parts: [['wc', 'short for "word count"'], ['-l', 'count lines and not words']] }),
        s('See how it begins', 'The first lines show you what a line looks like.', 'head -3 visitors.txt', 'Each line has a time and a name.', { parts: [['head', 'the start of a file'], ['-3', 'three lines']] }),
        s('See how it ends', 'The newest visitor is at the end.', 'tail -3 visitors.txt', 'The last name is Rosa Lim.', { parts: [['tail', 'the end of a file']] }),
        s('Save the number', 'The sign > puts the answer into a file and not on the screen.', 'wc -l visitors.txt > ~/count.txt', 'Nothing on the screen, because it went into the file.', { parts: [['> ~/count.txt', 'put it into this file. ~ is your home folder.']], ok: has('/home/ops/count.txt', /140/) }),
        s('Save the last visitor', 'The same idea, with one line.', 'tail -1 visitors.txt > ~/last.txt', 'The last line is saved.', { ok: has('/home/ops/last.txt', /Rosa Lim/) }),
        s('Read both answers', 'cat can show two files, one after the other.', 'cat ~/count.txt ~/last.txt', '140 visitors, and Rosa Lim came last.'),
      ],
    },
  },
  {
    id: 'search-text',
    title: 'Search for a word in a file',
    tier: 'beginner',
    minutes: 10,
    skills: ['linux', 'shell'],
    ticket: { from: 'Customer support', ask: 'A customer called Rivera asks about their orders. Save every order line of Rivera in /home/ops/rivera.txt. Also save the number of cancelled orders in /home/ops/cancelled.txt. The orders are in /srv/orders/orders.txt.', why: 'The customer is on the phone and waits.' },
    learn: [['grep WORD FILE', 'shows only the lines with this word'], ['grep -i WORD FILE', 'treats capital and small letters as the same'], ['grep -c WORD FILE', 'counts the lines'], ['grep WORD FILE > RESULT', 'saves the lines in a file']],
    setup(m) {
      const who = ['Cruz', 'Okoro', 'Li', 'Haddad', 'Novak', 'Ali'];
      m.write('/srv/orders/orders.txt', Array.from({ length: 90 }, (_, i) => `${1001 + i} ${i === 22 || i === 61 ? 'Rivera' : i === 47 ? 'RIVERA' : who[i % 6]} ${i % 13 === 5 ? 'CANCELLED' : i % 4 === 1 ? 'SENT' : 'PAID'}`).join('\n') + '\n');
    },
    checks: [
      check('rivera.txt has all three orders of Rivera, and nobody else', (m) => { const t = m.read('/home/ops/rivera.txt').trim().split('\n'); return t.length === 3 && t.every((l) => /rivera/i.test(l)); }),
      check('cancelled.txt has the number of cancelled orders', has('/home/ops/cancelled.txt', /^\s*7\s*$/)),
    ],
    hints: ['grep needs two things: the word, and the file.', 'One order is written with capital letters. grep -i finds both.', 'grep -c gives a number. Add > and a file name to save it.'],
    solution: ['grep -i rivera /srv/orders/orders.txt > ~/rivera.txt', 'grep -c CANCELLED /srv/orders/orders.txt > ~/cancelled.txt'],
    lesson: 'grep finds lines. Add -i when you are not sure about capital letters, and -c when you only need the number.',
    real: 'You will use grep on logs every day. Typical words are error, failed, denied, and the number of one order or request.',
    interview: [
      { q: 'How do you find every line with "error" in a log, whatever the case?', a: 'grep -i error and the file name.' },
      { q: 'How do you search in all files of a folder?', a: 'grep -r WORD FOLDER searches the folder and everything below it.' },
      { q: 'How do you show lines that do not contain a word?', a: 'grep -v WORD FILE.' },
    ],
    sources: [man('grep', 1)],
    guide: {
      story: 'A customer called Rivera is on the phone and asks about their orders. The order file is long. You find the right lines in seconds.',
      words: ['command', 'path'],
      steps: [
        s('See what a line looks like', 'You need to know the form before you search.', 'head -3 /srv/orders/orders.txt', 'Each line has an order number, a name and a state.'),
        s('Search for the name', 'grep keeps only the lines with your word.', 'grep Rivera /srv/orders/orders.txt', 'Two orders. But is that all?', { parts: [['grep', 'show the lines with this word'], ['Rivera', 'the word'], ['/srv/orders/orders.txt', 'the file to search']] }),
        s('Search again, and ignore capital letters', 'For Linux, Rivera and RIVERA are two different words. People do not write so exactly.', 'grep -i rivera /srv/orders/orders.txt', 'Three orders. The first search missed one.', { parts: [['-i', 'capital and small letters are the same']] }),
        s('Save the three lines', 'Use the search that found everything.', 'grep -i rivera /srv/orders/orders.txt > ~/rivera.txt', 'The lines are in rivera.txt.', { ok: (m) => m.read('/home/ops/rivera.txt').trim().split('\n').length === 3 }),
        s('Count the cancelled orders', 'You do not need the lines, only the number.', 'grep -c CANCELLED /srv/orders/orders.txt', '7 orders were cancelled.', { parts: [['-c', 'count the lines']] }),
        s('Save the number', 'Press the arrow up key to get your last command back. Then add the end.', 'grep -c CANCELLED /srv/orders/orders.txt > ~/cancelled.txt', 'The number is saved.', { ok: has('/home/ops/cancelled.txt', /7/) }),
        s('Read your answer', 'Look once before you send it.', 'cat ~/rivera.txt ~/cancelled.txt', 'Three orders, and the number 7. You can answer the customer now.'),
      ],
    },
  },
  {
    id: 'chain-commands',
    title: 'Join small commands into a bigger one',
    tier: 'beginner',
    minutes: 15,
    skills: ['linux', 'shell'],
    ticket: { from: 'Shop owner', ask: 'Every sale is one line in /srv/shop/sales.txt. Which product sold most? Save the best product with its number in /home/ops/best.txt.', why: 'The shop orders new stock today.' },
    learn: [['sort FILE | uniq -c', 'counts lines that are the same'], ['grep WORD FILE | wc -l', 'sends the answer of one command into the next'], ['sort -rn | head -1', 'keeps the largest number']],
    setup(m) {
      const all = [...Array<string>(25).fill('coffee'), ...Array<string>(18).fill('tea'), ...Array<string>(9).fill('cake')];
      m.write('/srv/shop/sales.txt', all.map((_, i) => all[(i * 7) % 52]).join('\n') + '\n');
    },
    checks: [check('best.txt has the best product with its number, and nothing else', has('/home/ops/best.txt', /^\s*25 coffee\s*$/))],
    hints: ['uniq -c counts only lines that stand next to each other. sort puts them together.', 'sort -rn sorts by number, with the largest first.', 'head -1 keeps the first line. Save it with >.'],
    solution: ['sort /srv/shop/sales.txt | uniq -c | sort -rn | head -1 > ~/best.txt'],
    lesson: 'Build a chain one command at a time and look at the answer after each one. Then a long command is never a mystery.',
    real: 'The same chain answers many questions at work: the most common error, the busiest visitor, the page that fails most.',
    interview: [
      { q: 'What does the pipe do?', a: 'It sends the output of the command on the left to the command on the right.' },
      { q: 'Why do you sort before uniq?', a: 'uniq only compares neighbouring lines, so equal lines must stand together first.' },
      { q: 'What is the difference between | and >?', a: '| sends output to another command. > writes it into a file.' },
    ],
    sources: [man('sort', 1), man('uniq', 1), bash],
    guide: {
      story: 'A shop writes one line for each sale. You find the best product by joining four small commands.',
      words: ['command', 'pipe'],
      steps: [
        s('Look at the sales', 'Five lines are enough to see the form.', 'head -5 /srv/shop/sales.txt', 'One product on each line, in mixed order.'),
        s('Put equal lines together', 'You only look at the first lines, so a long list does not fill the screen.', 'sort /srv/shop/sales.txt | head -5', 'cake, cake, cake. The list is in order now.', { parts: [['sort', 'put the lines in order'], ['|', 'send the result to the next command'], ['head -5', 'show five lines']] }),
        s('Count them', 'uniq -c joins equal lines and puts the number in front.', 'sort /srv/shop/sales.txt | uniq -c', 'Three lines: 9 cake, 25 coffee, 18 tea. Fifty-two lines became three.', { parts: [['uniq', 'join equal lines'], ['-c', 'and count them']] }),
        s('Put the largest number first', 'Add one more command at the end. Press the arrow up key to get your last line back.', 'sort /srv/shop/sales.txt | uniq -c | sort -rn', 'coffee is on top with 25.', { parts: [['-n', 'sort as numbers'], ['-r', 'reverse: the largest first']] }),
        s('Save only the winner', 'Keep the first line and write it into a file.', 'sort /srv/shop/sales.txt | uniq -c | sort -rn | head -1 > ~/best.txt', 'You built a chain of four commands. Engineers use exactly this chain at work.', { ok: has('/home/ops/best.txt', /25 coffee/) }),
        s('Check it', 'Read the file once.', 'cat ~/best.txt', '25 coffee. The shop can order.'),
      ],
    },
  },
  {
    id: 'use-sudo',
    title: 'Know who you are, and when to use sudo',
    tier: 'beginner',
    minutes: 10,
    skills: ['linux', 'identity'],
    ticket: { from: 'Platform team', ask: 'Replace the welcome text in /etc/motd with the text in /home/ops/welcome.txt.', why: 'People see this text when they sign in, and the old one names the wrong team.' },
    learn: [['whoami', 'shows the account you use'], ['id', 'shows your groups too'], ['sudo -u USER COMMAND', 'runs one command as another account'], ['sudo cp FILE TARGET', 'copies as administrator']],
    setup(m) {
      m.write('/etc/motd', 'Welcome. Questions? Ask the old team.\n');
      m.write('/home/ops/welcome.txt', 'Welcome to web-01. Questions? Ask the platform team.\n', OPS);
    },
    checks: [check('/etc/motd has the new text', has('/etc/motd', /^Welcome to web-01\. Questions\? Ask the platform team\.\s*$/)), check('/etc/motd still belongs to root', (m) => m.get('/etc/motd')?.owner === 'root' && (m.get('/etc/motd')!.mode & 0o22) === 0)],
    hints: ['Try it without sudo first and read the error.', 'ls -l /etc/motd shows who owns the file.', 'Put sudo in front of the same command.'],
    solution: ['sudo cp ~/welcome.txt /etc/motd'],
    lesson: 'Work as yourself, and use sudo for the one command that needs it. "Permission denied" is a question: should you really change this?',
    real: 'Companies record every use of sudo. Never work as root all day, because then one typing mistake can destroy a server.',
    interview: [
      { q: 'What does sudo do?', a: 'It runs one command with the rights of another account, normally root, if the rules allow you to.' },
      { q: 'Why not sign in as root directly?', a: 'You lose the record of who did what, and every mistake has full power.' },
      { q: 'How do you see which groups you are in?', a: 'With id or groups.' },
    ],
    sources: [man('id', 1), man('sudo', 8)],
    guide: {
      story: 'People see a welcome text when they sign in. It names the wrong team. You may read the file, but only the administrator may change it.',
      words: ['root', 'sudo', 'group'],
      steps: [
        s('Ask who you are', 'Every command runs as an account. Your rights depend on it.', 'whoami', 'You are ops, an ordinary account.'),
        s('See your groups', 'Groups give extra rights.', 'id', 'You are in the group sudo. Members of this group may act as administrator.'),
        s('Read the old text', 'Reading is allowed for everybody here.', 'cat /etc/motd', 'It names the old team. This must change.'),
        s('See who owns the file', 'The owner decides who may change it.', 'ls -l /etc/motd', 'It says root root. root is the administrator. Others have only r, which means read.'),
        s('Try to replace it', 'This will fail, and that is planned. Learn what the message looks like.', 'cp ~/welcome.txt /etc/motd', 'Permission denied. Nothing is broken. The server says: you may not do this as ops.'),
        s('Do it as administrator', 'The same command, with sudo in front.', 'sudo cp ~/welcome.txt /etc/motd', 'No message, so it worked.', { parts: [['sudo', 'run this one command as administrator'], ['cp', 'copy'], ['~/welcome.txt', 'this file'], ['/etc/motd', 'over this one']], ok: has('/etc/motd', /platform team/) }),
        s('Check the result', 'You do not need sudo to read it.', 'cat /etc/motd', 'The new text is there.'),
      ],
    },
  },
  {
    id: 'number-permissions',
    title: 'Read and set file permissions',
    tier: 'beginner',
    minutes: 15,
    skills: ['linux', 'identity'],
    ticket: { from: 'Shop team', ask: 'In /home/ops/shop, diary.txt must be private to you. Everyone may read report.txt, but only you may change it. start.sh must be able to run.', why: 'Right now everybody can change the report, and the start script does not run.' },
    learn: [['ls -l', 'shows the permissions of each file'], ['chmod 600 FILE', 'only the owner may read and change it'], ['chmod 644 FILE', 'everyone may read it, only the owner may change it'], ['chmod 755 FILE', 'everyone may run it']],
    setup(m) {
      m.mkdirp('/home/ops/shop', OPS);
      m.write('/home/ops/shop/diary.txt', 'A quiet day.\n', OPS);
      m.write('/home/ops/shop/report.txt', 'Sales: 52\n', { ...OPS, mode: 0o666 });
      m.write('/home/ops/shop/start.sh', '#!/bin/bash\necho "The shop is open"\n', OPS);
    },
    checks: [check('Only you can read and change diary.txt', mode('/home/ops/shop/diary.txt', 0o600)), check('Everyone can read report.txt, and only you can change it', mode('/home/ops/shop/report.txt', 0o644)), check('start.sh can run, and only you can change it', (m) => { const b = m.get('/home/ops/shop/start.sh')?.mode ?? 0; return (b & 0o100) > 0 && (b & 0o22) === 0; })],
    hints: ['ls -l shows three groups of letters: owner, group, everyone else.', 'Add up the numbers: read is 4, write is 2, run is 1.', 'Private is 600. Readable for all is 644. A program is 755.'],
    solution: ['cd ~/shop', 'chmod 600 diary.txt', 'chmod 644 report.txt', 'chmod 755 start.sh'],
    lesson: 'Read is 4, write is 2, run is 1. Add them up for the owner, the group, and everyone else. Three digits say it all.',
    real: 'If somebody suggests chmod 777, stop. It lets everybody change the file. Find out which account needs access and give it only that.',
    interview: [
      { q: 'What does chmod 640 mean?', a: 'The owner may read and write, the group may read, and others get nothing.' },
      { q: 'Why is 777 a bad idea?', a: 'Every account can change the file, so any attacker or mistake can replace it.' },
      { q: 'A script says Permission denied when you start it. What is the first check?', a: 'Whether it has the x permission. ls -l shows it, and chmod +x adds it.' },
    ],
    sources: [man('chmod', 1), coreutils],
    guide: {
      story: 'Three files in a shop folder have the wrong rules. Everybody can change the report, everybody can read your diary, and the start script does not run. You set each one right.',
      words: ['permissions', 'group', 'script'],
      steps: [
        s('Go to the folder', 'All three files are there.', 'cd ~/shop', 'You are in the folder shop.', { ok: at('/home/ops/shop') }),
        s('Read the rules', 'The letters at the start of each line are the rules.', 'ls -l', 'report.txt shows rw-rw-rw-. That is three times rw-: the owner, the group and everyone else may read and write.', { parts: [['r', 'in the answer: read'], ['w', 'write, which means change'], ['x', 'run it as a program'], ['-', 'not allowed']] }),
        s('Make the diary private', 'Each digit is one audience. 6 is read (4) plus write (2). 0 is nothing.', 'chmod 600 diary.txt', 'Only you can open it now.', { parts: [['chmod', 'change the rules'], ['6', 'you: read and write'], ['0', 'the group: nothing'], ['0', 'everyone else: nothing']], ok: mode('/home/ops/shop/diary.txt', 0o600) }),
        s('Protect the report', 'Everyone may read it, but only you may change it.', 'chmod 644 report.txt', 'You have 6, read and write. The others have 4, read.', { parts: [['6', 'you: read and write'], ['4', 'the group: read'], ['4', 'everyone else: read']], ok: mode('/home/ops/shop/report.txt', 0o644) }),
        s('Try to run the script', 'See the error first, so you know it when you meet it at work.', './start.sh', 'Permission denied. The file has no x, so Linux treats it as plain text.', { parts: [['./', 'the file in this folder']] }),
        s('Allow it to run', '7 is read (4), write (2) and run (1). 5 is read and run.', 'chmod 755 start.sh', 'The script is a program now.', { ok: (m) => ((m.get('/home/ops/shop/start.sh')?.mode ?? 0) & 0o100) > 0 }),
        s('Run it again', 'The same command as before.', './start.sh', 'The shop is open. It works.'),
        s('Look at all three', 'Compare this list with the one from step 2.', 'ls -l', 'rw------- for the diary, rw-r--r-- for the report, and rwxr-xr-x for the script. You can read these now.'),
      ],
    },
  },
  {
    id: 'look-at-programs',
    title: 'See what is running, and stop one program',
    tier: 'beginner',
    minutes: 10,
    skills: ['linux'],
    ticket: { from: 'Data team', ask: 'A test program called counter.py still runs on this server. Stop it. Do not touch the database.', why: 'The test ended yesterday and the program uses the server for nothing.' },
    learn: [['ps aux', 'lists every running program'], ['pgrep -af NAME', 'finds programs by name'], ['kill PID', 'asks a program to stop']],
    setup(m) {
      m.addUser('postgres', 995, '/var/lib/postgresql');
      m.proc('ops', 'python3 /home/ops/counter.py');
      m.proc('postgres', '/usr/lib/postgresql/postgres -D /var/lib/postgresql/data');
    },
    checks: [check('counter.py is stopped', (m) => !m.procs.some((p) => /counter\.py/.test(p.cmd))), check('The database still runs', (m) => m.procs.some((p) => /postgres -D/.test(p.cmd)))],
    hints: ['ps aux shows the number of each program in the second column.', 'pgrep -af counter finds it by name.', 'Use kill with the number, not with the name.'],
    solution: ['pgrep -af counter', 'kill 2100'],
    lesson: 'Every running program has a number, the PID. Find the right number first, then stop exactly that one.',
    real: 'Before you stop a program at work, find out who started it and why. If you are not sure, ask.',
    interview: [
      { q: 'What is a PID?', a: 'The number that Linux gives to each running process. You use it to look at or stop that process.' },
      { q: 'How do you find a process by name?', a: 'pgrep -af NAME, or ps aux piped into grep.' },
      { q: 'What does kill do by default?', a: 'It sends SIGTERM, which asks the process to stop and lets it clean up.' },
    ],
    sources: [man('ps', 1), man('pgrep', 1), man('kill', 1)],
    guide: {
      story: 'Somebody forgot to stop a test program. The database on the same server is important and must keep running. You stop exactly one program.',
      words: ['process', 'command'],
      steps: [
        s('List every program', 'See what runs before you stop anything.', 'ps aux', 'The first column is the account, the second is the PID, and the last is the program. You can see counter.py and the database postgres.', { parts: [['ps', 'show running programs'], ['aux', 'all of them, with details']] }),
        s('Find the test program by name', 'On a real server the list has hundreds of lines. Searching is faster.', 'pgrep -af counter', 'One line. It starts with 2100, the number of this program.', { parts: [['pgrep', 'find programs by name'], ['-af', 'show the whole command']] }),
        s('Ask it to stop', 'kill sounds hard, but it is a polite request. You use the number from the last step.', 'kill 2100', 'No message means the request was sent.', { parts: [['kill', 'ask a program to stop'], ['2100', 'its number']], ok: (m) => !m.procs.some((p) => /counter\.py/.test(p.cmd)) }),
        s('Check that it is gone', 'Search for it again.', 'pgrep -af counter', 'No answer. It does not run any more.'),
        s('Check that the database is fine', 'Make sure that you stopped the right one.', 'pgrep -af postgres', 'postgres still runs. Good work.'),
      ],
    },
  },
  {
    id: 'start-stop',
    title: 'Start, stop and check a service',
    tier: 'beginner',
    minutes: 15,
    skills: ['linux'],
    ticket: { from: 'Web team', ask: 'The service website is installed but switched off. Start it, and make sure that it also starts after a reboot.', why: 'The site goes public today.' },
    learn: [['systemctl status NAME', 'shows how a service is doing'], ['sudo systemctl start NAME', 'starts it now'], ['sudo systemctl stop NAME', 'stops it'], ['sudo systemctl enable NAME', 'starts it at every boot'], ['curl URL', 'opens a web address']],
    setup(m) {
      app(m, 'website', 987, '/opt/website/website');
      m.programs['/opt/website/website'] = () => ({ logs: ['website is listening on port 8000'], listen: { port: 8000, handle: () => ({ status: 200, body: 'Hello, the website works.\n' }) } });
      m.install('website', unit('Company website', '/opt/website/website', 'website'), { start: false, enabled: false });
    },
    checks: [check('website is running', (m) => active(m, 'website')), check('website answers on port 8000', (m) => get(m, 8000, '/') === 200), check('website starts after a reboot', (m) => !!m.services.get('website')?.enabled)],
    hints: ['systemctl status website shows two facts: is it running, and is it enabled?', 'start works now. enable works at the next boot. You need both.', 'Changing a service needs sudo. Looking at it does not.'],
    solution: ['sudo systemctl start website', 'sudo systemctl enable website'],
    lesson: 'start is for now and enable is for every boot. A service needs both, and you check it with a real request.',
    real: 'Many outages begin with a reboot: somebody started a service by hand months ago and never enabled it.',
    interview: [
      { q: 'What is the difference between a program and a service?', a: 'A service is a program that the system runs in the background and watches. It can start at boot and restart after a crash.' },
      { q: 'A service runs now but is gone after a reboot. Why?', a: 'It was started but never enabled.' },
      { q: 'How do you see why a service failed?', a: 'systemctl status shows the last lines, and journalctl -u NAME shows the full log.' },
    ],
    sources: [man('systemctl', 1)],
    guide: {
      story: 'A website is installed on the server, but nobody switched it on. You start it, test it, stop it once to see what happens, and make it start by itself.',
      words: ['service', 'port', 'sudo'],
      steps: [
        s('Look at the service', 'systemctl controls all services. status only looks, so it is always safe.', 'systemctl status website', 'Two important words: disabled means it does not start at boot. inactive (dead) means it is off now.', { parts: [['systemctl', 'the tool for services'], ['status', 'how is it doing?'], ['website', 'the name of the service']] }),
        s('Start it', 'Changing a service needs the administrator.', 'sudo systemctl start website', 'No message means it started.', { parts: [['sudo', 'as administrator'], ['start', 'switch it on now']], ok: (m) => active(m, 'website') }),
        s('Open the website', 'curl opens a web address from the command line. localhost means this same server.', 'curl http://localhost:8000/', 'Hello, the website works.', { parts: [['curl', 'open a web address'], ['localhost', 'this server'], [':8000', 'the port, the door where the website listens']] }),
        s('Stop it', 'See what visitors see when a service is off.', 'sudo systemctl stop website', 'The service is off again.', { ok: (m) => !active(m, 'website') }),
        s('Try to open it now', 'This will fail, and that is planned.', 'curl http://localhost:8000/', 'Connection refused. It means: nobody listens at this door. You will see this message often at work.'),
        s('Start it again', 'Now let it run.', 'sudo systemctl start website', 'It runs.', { ok: (m) => active(m, 'website') }),
        s('Make it start at every boot', 'start is for now only. After a reboot it would be off.', 'sudo systemctl enable website', 'The message about a symlink is normal. It is now in the list of services that start at boot.', { parts: [['enable', 'start it at every boot']], ok: (m) => !!m.services.get('website')?.enabled }),
        s('Look at it once more', 'Compare it with step 1.', 'systemctl status website', 'enabled, and active (running). Both words changed.'),
      ],
    },
  },
  {
    id: 'ask-website',
    title: 'Ask a website how it is doing',
    tier: 'beginner',
    minutes: 10,
    skills: ['linux', 'networking'],
    ticket: { from: 'Web team', ask: 'Test three pages on http://localhost:8000: the home page /, /prices and /report. Write each status code in /home/ops/codes.txt, one line for each page: home, prices, report.', why: 'Users say that "the site is broken", and we must know which page.' },
    learn: [['curl URL', 'opens a web address'], ['curl -i URL', 'also shows the status code'], ['sudo ss -tlnp', 'shows which ports are open'], ['echo text >> FILE', 'adds a line to a file']],
    setup(m) {
      const p = m.proc('www-data', '/opt/site/site --port 8000');
      m.listeners.push({ port: 8000, addr: '0.0.0.0', pid: p.pid, name: 'site', handle: (x) => (x === '/' ? { status: 200, body: 'Welcome\n' } : x === '/report' ? { status: 500, body: 'The report program crashed\n' } : { status: 404, body: 'There is no such page\n' }) });
    },
    checks: [check('codes.txt has the code of the home page', has('/home/ops/codes.txt', /home.*\b200\b/)), check('codes.txt has the code of /prices', has('/home/ops/codes.txt', /prices.*\b404\b/)), check('codes.txt has the code of /report', has('/home/ops/codes.txt', /report.*\b500\b/))],
    hints: ['curl -i shows the status code in the first line.', 'Ask the three pages one by one.', 'Use > for the first line and >> for the next two.'],
    solution: ['curl -i http://localhost:8000/', 'curl -i http://localhost:8000/prices', 'curl -i http://localhost:8000/report', 'echo "home 200" > ~/codes.txt', 'echo "prices 404" >> ~/codes.txt', 'echo "report 500" >> ~/codes.txt'],
    lesson: 'The first digit tells you who has the problem. 2 means good, 4 means the request is wrong, and 5 means the server failed.',
    real: 'When somebody says "the site is down", first ask which page and which code. 404 and 500 go to different people.',
    interview: [
      { q: 'What is the difference between 404 and 500?', a: '404 means the server works but has no such page. 500 means the server tried and failed.' },
      { q: 'What does "connection refused" tell you?', a: 'The machine answered, but no program listens on that port.' },
      { q: 'What is a port?', a: 'A number that leads a connection to one program on a server. Web servers normally use 80 and 443.' },
    ],
    sources: [man('curl', 1), { title: 'HTTP response status codes, MDN', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status' }],
    guide: {
      story: 'Users say that the site is broken. That can mean many things. You test three pages from the command line and write down what the server says.',
      words: ['port', 'status code'],
      steps: [
        s('See which doors are open', 'A website listens on a port. First check that somebody is there.', 'sudo ss -tlnp', 'There is a line with :8000 and the program site. Port 22 is SSH, the way to sign in.', { parts: [['ss', 'show connections'], ['-tlnp', 'open ports, as numbers, with the program']] }),
        s('Open the home page', 'curl is a web browser without pictures.', 'curl http://localhost:8000/', 'Welcome. The home page works.', { parts: [['curl', 'open a web address'], ['localhost', 'this same server'], [':8000', 'the port']] }),
        s('Ask for the status code too', 'A browser hides this number. Engineers look at it first.', 'curl -i http://localhost:8000/', 'The first line says 200 OK. 200 means good.', { parts: [['-i', 'also show the information at the top']] }),
        s('Test the prices page', 'The same question for the second page.', 'curl -i http://localhost:8000/prices', '404 Not Found. The server works, but it has no page with this name.'),
        s('Test the report page', 'And the third one.', 'curl -i http://localhost:8000/report', '500 Internal Server Error. The page exists, but the program behind it crashed. This one needs an engineer.'),
        s('Write down the first code', 'One > starts a new file.', 'echo "home 200" > ~/codes.txt', 'The first line is saved.', { ok: has('/home/ops/codes.txt', /home 200/) }),
        s('Add the second', 'Two >> add a line and keep the old ones.', 'echo "prices 404" >> ~/codes.txt', 'The second line is saved.', { ok: has('/home/ops/codes.txt', /prices 404/) }),
        s('Add the third', 'The same again.', 'echo "report 500" >> ~/codes.txt', 'Now the web team knows exactly which page has which problem.', { ok: has('/home/ops/codes.txt', /report 500/) }),
      ],
    },
  },
  {
    id: 'git-look',
    title: 'Read the history of a project',
    tier: 'beginner',
    minutes: 10,
    skills: ['git'],
    ticket: { from: 'Café owner', ask: 'The price of tea in /home/ops/menu is wrong since last week. Who changed it? Write the name in /home/ops/who.txt. Do not change the menu.', why: 'We want to ask that person why, before we change it again.' },
    learn: [['git status', 'shows your branch and what changed'], ['git log --oneline', 'lists the saved changes, newest first'], ['git show NAME', 'shows one change in full']],
    setup(m) {
      seedRepo(m, '/home/ops/menu', 'ops', [
        { msg: 'Add the menu', author: 'Mara Cruz <mara@company.example>', daysAgo: 60, files: { 'menu.txt': 'coffee 3.00\ntea 2.50\n' } },
        { msg: 'Change the price of tea', author: 'Jon Bell <jon@company.example>', daysAgo: 7, files: { 'menu.txt': 'coffee 3.00\ntea 25.00\n' } },
        { msg: 'Add opening hours', author: 'Aya Sato <aya@company.example>', daysAgo: 2, files: { 'hours.txt': 'Monday to Friday\n' } },
      ]);
    },
    checks: [check('who.txt names the person who changed the price', (m) => /jon/i.test(m.read('/home/ops/who.txt')) && !/mara|aya/i.test(m.read('/home/ops/who.txt'))), check('The menu is unchanged', has('/home/ops/menu/menu.txt', /^coffee 3\.00\ntea 25\.00\n$/))],
    hints: ['Git commands work inside the project folder.', 'git log --oneline lists the changes. One message is about tea.', 'git show and the short code at the start of the line shows who, when and what.'],
    solution: ['cd ~/menu', 'git log --oneline', 'git show HEAD~1', 'echo "Jon Bell" > ~/who.txt'],
    lesson: 'Git remembers who changed what, when and why. Reading the history is safe and never changes anything.',
    real: 'In an incident, "what changed last?" is the best first question. With Git you can answer it in one minute.',
    interview: [
      { q: 'What is Git?', a: 'A tool that keeps the full history of a set of files, with who changed what and why.' },
      { q: 'What is a commit?', a: 'One saved change with an author, a time and a message.' },
      { q: 'What does HEAD mean?', a: 'The commit you are on now, normally the newest on your branch.' },
    ],
    sources: [gitDoc('log'), gitDoc('show'), gitDoc('status')],
    guide: {
      story: 'A café keeps its menu in Git. The price of tea is wrong. You look into the history and find out who changed it. You only read, so nothing can go wrong.',
      words: ['repository', 'commit', 'branch'],
      steps: [
        s('Go to the project', 'Git works inside the project folder.', 'cd ~/menu', 'You are in the folder menu.', { ok: at('/home/ops/menu') }),
        s('Read the menu', 'See the problem with your own eyes.', 'cat menu.txt', 'tea 25.00. That is an expensive tea.'),
        s('Ask Git where you stand', 'This command only looks. Use it whenever you are unsure.', 'git status', 'You are on the branch main, and nothing is changed.'),
        s('List the saved changes', 'The newest is on top.', 'git log --oneline', 'Three changes. The one in the middle says: Change the price of tea.', { parts: [['git log', 'show the history'], ['--oneline', 'one line for each change']] }),
        s('Open that change', 'HEAD is the newest change. ~1 means one step before it.', 'git show HEAD~1', 'The author is Jon Bell. The line with - is the old price 2.50, and the line with + is the new price 25.00. Somebody lost a dot.', { parts: [['git show', 'show one change in full'], ['HEAD~1', 'one before the newest']], also: /^git show [0-9a-f]{4,}/ }),
        s('Write down the name', 'Then the owner can ask.', 'echo "Jon Bell" > ~/who.txt', 'You answered the question and changed nothing in the project.', { ok: has('/home/ops/who.txt', /Jon/) }),
      ],
    },
  },
  {
    id: 'first-script',
    title: 'Write your first Bash script',
    tier: 'intermediate',
    minutes: 20,
    skills: ['linux', 'shell', 'automation'],
    ticket: { from: 'Team lead', ask: 'Write /home/ops/hello.sh. When it runs with a name, it prints Hello and the name. When the name is missing, it prints a short help text and ends with exit code 1.', why: 'Every bigger script needs the same three things: input, a check, and an honest exit code.' },
    learn: [['#!/bin/bash', 'the first line says which program runs the file'], ['$1', 'the first word after the script name'], ['if [ -z "$1" ]; then', 'asks whether it is empty'], ['exit 1', 'ends and reports a failure'], ['chmod +x FILE', 'allows the file to run']],
    setup() {},
    checks: [
      check('hello.sh can be run', (m) => ((m.get('/home/ops/hello.sh')?.mode ?? 0) & 0o100) > 0),
      check('hello.sh Ana prints Hello Ana', (m) => /^Hello,? Ana\W*$/m.test(script(m, '/home/ops/hello.sh Ana').out) && /Ben/.test(script(m, '/home/ops/hello.sh Ben').out)),
      check('Without a name it ends with exit code 1', (m) => !!m.get('/home/ops/hello.sh') && script(m, '/home/ops/hello.sh').code === 1),
    ],
    hints: ['Start with two lines: #!/bin/bash and echo "Hello $1".', 'Run it with bash hello.sh Ana while you build it.', 'Add the check at the top: if [ -z "$1" ]; then, a help text, exit 1, fi.'],
    solution: ["cat > ~/hello.sh <<'EOF'\n#!/bin/bash\nif [ -z \"$1\" ]; then\n  echo \"Write a name after the command\"\n  exit 1\nfi\necho \"Hello $1\"\nEOF", 'chmod +x ~/hello.sh', '~/hello.sh Ana', '~/hello.sh', 'echo $?'],
    lesson: 'A script is a list of commands in a file. Check the input first, then do the work, and end with the right exit code.',
    real: 'Test a script with good input, with no input and with wrong input. Most broken scripts were only tested with good input.',
    interview: [
      { q: 'What does the first line #!/bin/bash do?', a: 'It tells Linux which program must run the file.' },
      { q: 'What is $1 in a script?', a: 'The first argument, the first word after the script name.' },
      { q: 'What does exit code 0 mean?', a: 'Success. Every other number means that something failed.' },
    ],
    sources: [bash],
    guide: {
      story: 'You write a script of a few lines. First it says hello, then it takes a name, and at last it checks its input. You build it in small parts and test each one.',
      words: ['script', 'variable', 'exit code'],
      steps: [
        s('Write the smallest script', 'nano opens an editor. A script is only a text file with commands in it.', 'nano ~/hello.sh', 'The file is saved. It has two lines.', { parts: [['#!/bin/bash', 'run this file with Bash'], ['echo', 'print a text']], file: { path: '/home/ops/hello.sh', text: '#!/bin/bash\necho "Hello"\n' }, ok: has('/home/ops/hello.sh', /^#!\/bin\/bash\n[\s\S]*Hello/) }),
        s('Run it', 'bash and the file name runs the commands inside.', 'bash ~/hello.sh', 'Hello. Your first script works.'),
        s('Let it use a name', '$1 is the first word that you type after the script name.', 'nano ~/hello.sh', 'The script now puts the name into the text.', { file: { path: '/home/ops/hello.sh', from: 'echo "Hello"', to: 'echo "Hello $1"' }, ok: has('/home/ops/hello.sh', /\$1/) }),
        s('Run it with a name', 'Ana is now $1.', 'bash ~/hello.sh Ana', 'Hello Ana. Try it with your own name too.'),
        s('Check the input', 'What if somebody forgets the name? A good script says so.', 'nano ~/hello.sh', 'The script checks before it works.', {
          parts: [['if [ -z "$1" ]', 'is the first word empty?'], ['then ... fi', 'if yes, do this. fi ends the if.'], ['exit 1', 'stop here and report a failure']],
          file: { path: '/home/ops/hello.sh', text: '#!/bin/bash\nif [ -z "$1" ]; then\n  echo "Write a name after the command"\n  exit 1\nfi\necho "Hello $1"\n' }, ok: has('/home/ops/hello.sh', /if[\s\S]*exit 1/),
        }),
        s('Allow it to run by itself', 'Then you do not need the word bash in front.', 'chmod +x ~/hello.sh', 'The file is a program now.', { parts: [['+x', 'add the right to run it']], ok: (m) => ((m.get('/home/ops/hello.sh')?.mode ?? 0) & 0o100) > 0 }),
        s('Run it without a name', 'Test the bad case on purpose.', '~/hello.sh', 'It asks for a name and does not print a wrong hello.'),
        s('Read the exit code', '$? holds the number that the last command left behind.', 'echo $?', '1 means it failed. Other programs can now see that too.'),
      ],
    },
  },
  {
    id: 'repeat-work',
    title: 'Let a loop do the boring work',
    tier: 'intermediate',
    minutes: 15,
    skills: ['linux', 'shell', 'automation'],
    ticket: { from: 'Platform team', ask: 'Before tonight’s change, make a copy of every .conf file in /home/ops/configs. The copy of app.conf must be called app.conf.bak, and so on for all files.', why: 'There are five files today, but the next server has five hundred.' },
    learn: [['for f in *.conf; do ... done', 'repeats the commands for each file'], ['echo "$f"', 'shows the current file'], ['cp "$f" "$f.bak"', 'copies it to a new name'], ['ls *.bak', 'lists the copies']],
    setup(m) {
      m.mkdirp('/home/ops/configs', OPS);
      for (const n of ['app', 'db', 'mail', 'search', 'web']) m.write(`/home/ops/configs/${n}.conf`, `name=${n}\n`, OPS);
      m.write('/home/ops/configs/README', 'Settings for the test server\n', OPS);
    },
    checks: [check('Every .conf file has a .bak copy with the same text', (m) => ['app', 'db', 'mail', 'search', 'web'].every((n) => m.read(`/home/ops/configs/${n}.conf.bak`) === `name=${n}\n`)), check('README was not copied, and the originals are unchanged', (m) => !m.get('/home/ops/configs/README.bak') && ['app', 'db', 'mail', 'search', 'web'].every((n) => m.read(`/home/ops/configs/${n}.conf`) === `name=${n}\n`))],
    hints: ['*.conf means every name that ends in .conf.', 'First only print the names: for f in *.conf; do echo "$f"; done.', 'Then replace echo with cp "$f" "$f.bak".'],
    solution: ['cd ~/configs', 'for f in *.conf; do echo "$f"; done', 'for f in *.conf; do cp "$f" "$f.bak"; done', 'ls *.bak'],
    lesson: 'Print first, then act. A loop that prints the names shows you exactly what the real loop will change.',
    real: 'Always put quotes around "$f". Without them, a file name with a space breaks into two names.',
    interview: [
      { q: 'How do you run one command for many files?', a: 'With a for loop over a pattern, or with find and xargs for large trees.' },
      { q: 'Why put quotes around "$f"?', a: 'A file name can contain spaces. Quotes keep it in one piece.' },
      { q: 'How do you test a loop that deletes files?', a: 'Run it with echo in front of the command first and read what it would do.' },
    ],
    sources: [bash, man('cp', 1)],
    guide: {
      story: 'Five settings files need a backup copy. You could type five commands. You write one loop instead, and it works for five hundred files too.',
      words: ['variable', 'backup', 'configuration'],
      steps: [
        s('Go to the folder', 'The loop works on the files in the folder where you are.', 'cd ~/configs', 'You are in configs.', { ok: at('/home/ops/configs') }),
        s('See the files', 'Know what is there.', 'ls', 'Five files end in .conf, and there is a README. The README needs no copy.'),
        s('See what the pattern matches', 'The star stands for any text.', 'ls *.conf', 'Exactly the five files, without the README.', { parts: [['*.conf', 'every name that ends in .conf']] }),
        s('Write a loop that only prints', 'This is safe. You see what a real loop would work on.', 'for f in *.conf; do echo "$f"; done', 'Five names, one after the other. The loop ran five times.', { parts: [['for f in *.conf', 'take each file, and call it f'], ['do', 'here the work begins'], ['echo "$f"', 'print the name. $f is the current file.'], ['done', 'here the work ends']] }),
        s('Let the loop make the copies', 'Press the arrow up key, then replace echo "$f" with the copy command.', 'for f in *.conf; do cp "$f" "$f.bak"; done', 'No message, and five copies in one moment.', { parts: [['cp "$f" "$f.bak"', 'copy the file to its own name plus .bak']], ok: there('/home/ops/configs/web.conf.bak') }),
        s('Check the copies', 'Count them.', 'ls *.bak', 'Five copies. With five hundred files, the command would be the same.'),
      ],
    },
  },
];
export const starterGuides: Record<string, Guide> = Object.fromEntries(list.map((x) => [x.id, x.guide]));
export const starterMissions: Mission[] = list.map(({ guide: _, ...m }) => m);
