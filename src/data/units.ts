/**
 * What a learner reads before the hands-on part: goals, what to know first, the ideas, and a quick check.
 * One unit for each mission and each lab. The tests check that every unit is complete.
 */

/** `pic` is an entry of the command guide. Its before and after picture is shown under the idea. */
export type Idea = { title: string; text: string; pic?: string };
export type Question = { q: string; a: string[]; right: number; why: string };
export type Unit = { can: string[]; need: string[]; ideas: Idea[]; quiz: Question[] };

const i = (title: string, text: string, pic?: string): Idea => ({ title, text, pic });
const q = (question: string, right: number, a: string[], why: string): Question => ({ q: question, right, a, why });
const u = (can: string[], need: string[], ideas: Idea[], quiz: Question[]): Unit => ({ can, need, ideas, quiz });

export const units: Record<string, Unit> = {
  // ---------------------------------------------------------------- first steps
  'move-around': u(
    ['Say where you are on a server', 'Walk into a folder and back out', 'Read a text file'], [],
    [
      i('A server has no desktop', 'You do not see windows or icons. You type a command, and the server answers with text. That window is called a terminal. It looks strange for one day, and then it is faster than a mouse.'),
      i('Folders are a tree', 'Everything starts at /, the top. /srv/office/accounts means: from the top, go into srv, then office, then accounts. This line is called a path.', 'cd-pwd'),
      i('Three commands to find your way', 'pwd asks "where am I?". ls asks "what is here?". cd says "go there". You will use these three more than any other.', 'ls'),
    ],
    [
      q('You are lost. Which command shows the folder you are in?', 0, ['pwd', 'ls', 'cd'], 'pwd shows your place. ls shows what is in it.'),
      q('What does cd .. do?', 2, ['It deletes the folder', 'It goes to your home folder', 'It goes up one level'], 'Two dots always mean the folder above.'),
      q('You type cd and a folder, and the server prints nothing. What happened?', 1, ['It failed', 'It worked', 'The server is slow'], 'No message normally means success. Errors are always printed.'),
    ]),
  'make-files': u(
    ['Make a folder', 'Move, rename and copy a file', 'Delete a file safely'], ['move-around'],
    [
      i('Copy keeps, move does not', 'cp makes a second file and leaves the first one. mv takes the file to a new place. Renaming is also mv, because a new name is a new place.', 'mv'),
      i('First what, then where', 'cp and mv need two names. The first is the file you have. The second is where it should go. Read it as "copy this to there".', 'cp'),
      i('Deleted means gone', 'rm has no recycle bin. So look with ls first, use the exact name, and read the line once more before you press Run.', 'rm'),
    ],
    [
      q('How do you rename a.txt to b.txt?', 1, ['cp a.txt b.txt', 'mv a.txt b.txt', 'rm a.txt b.txt'], 'mv gives the file a new name. cp would leave the old one there too.'),
      q('You deleted a file with rm. Where is it now?', 2, ['In the recycle bin', 'In the folder /tmp', 'It is gone'], 'There is no recycle bin. Only a backup can bring it back.'),
      q('In cp one.txt two.txt, which file is new?', 1, ['one.txt', 'two.txt', 'Both'], 'First what you have, then where it goes.'),
    ]),
  'read-files': u(
    ['Read the start or the end of a long file', 'Count lines', 'Save an answer in a file'], ['move-around'],
    [
      i('Do not print everything', 'Some files have millions of lines. If you print one with cat, your screen scrolls for minutes. Look at a small part first.', 'head-tail'),
      i('New lines are at the end', 'Most programs add new lines at the bottom. So the end of a file tells you what happened last. That is why tail is so useful.'),
      i('Keep an answer with >', 'A command normally writes to the screen. With > and a file name, the answer goes into the file. Careful: > replaces what was in the file before.', 'redirect'),
    ],
    [
      q('A log has two million lines. You want the newest. Which command?', 2, ['cat', 'head', 'tail'], 'New lines are added at the end, and tail shows the end.'),
      q('What does wc -l count?', 0, ['Lines', 'Letters', 'Files'], 'The letter l stands for lines.'),
      q('You run a command with > notes.txt and see nothing. Why?', 1, ['The command failed', 'The answer went into the file', 'The file is empty'], '> sends the answer into the file and not to the screen.'),
    ]),
  'search-text': u(
    ['Find every line with a word', 'Search without worrying about capital letters', 'Count results'], ['read-files'],
    [
      i('grep is a filter', 'Give it a word and a file. It reads every line and shows only those with your word. All other lines are hidden, not deleted.', 'grep'),
      i('Capital letters matter', 'For Linux, Rivera, rivera and RIVERA are three words. With -i, grep treats them as the same. When people typed the text, use -i.'),
      i('Options change how a command works', 'An option is a small word that begins with a minus sign, such as -i or -c. It goes after the command. -i ignores the case, -c counts, and -n shows line numbers.'),
    ],
    [
      q('grep Rivera misses a line with RIVERA. What do you add?', 1, ['-c', '-i', 'sudo'], '-i ignores the difference between capital and small letters.'),
      q('What does grep do with the lines that do not match?', 0, ['It does not show them', 'It deletes them', 'It moves them to the end'], 'grep only reads. The file stays as it was.'),
      q('You only want the number of matches. Which option?', 2, ['-i', '-n', '-c'], 'The letter c stands for count.'),
    ]),
  'chain-commands': u(
    ['Send the answer of one command into the next', 'Count how often each line appears', 'Build a long command in small steps'], ['read-files', 'search-text'],
    [
      i('Small tools, joined together', 'Linux commands do one small thing each. The sign | is called a pipe. It takes what the left command says and gives it to the right command.', 'pipe'),
      i('Sort first, then count', 'uniq -c counts equal lines, but only when they stand next to each other. So sort puts them together first.', 'sort-uniq'),
      i('Build it step by step', 'Nobody writes a long command in one go. Run the first part and look. Add one more part and look again. If something is wrong, you know which part did it.'),
    ],
    [
      q('What does the sign | do?', 0, ['Sends output to the next command', 'Writes into a file', 'Stops the command'], '| joins two commands. > writes into a file.'),
      q('Why is sort in front of uniq -c?', 1, ['It is faster', 'uniq only sees equal lines that are neighbours', 'uniq needs numbers'], 'Without sort, the same word can be counted in several small groups.'),
      q('What does sort -rn put on top?', 2, ['The shortest line', 'The oldest line', 'The largest number'], 'n sorts by number, and r turns the order around.'),
    ]),
  'tidy-files': u(
    ['Find files in many folders at once', 'Move a whole group of files with one command', 'Check a list before you delete'], ['make-files', 'move-around'],
    [
      i('One star, many files', 'The star stands for any text. INV-*.csv means every file that begins with INV- and ends with .csv. This is called a pattern.'),
      i('find looks into every folder below', 'ls shows one folder. find goes down into all of them. Use it when you do not know where a file is.', 'find'),
      i('Look, then delete', 'A pattern can match more than you think. Run it with find or ls first and read the list. Delete only when the list is right.', 'rm'),
    ],
    [
      q('Which files does *.tmp match?', 1, ['Files that contain tmp anywhere', 'Files that end in .tmp', 'Only a file called *.tmp'], 'The star is any text, and then the name must end in .tmp. contract-tmp-notes.txt does not match.'),
      q('What is safest before you delete with a pattern?', 0, ['List the files with the same pattern', 'Use sudo', 'Delete them one hour later'], 'The list shows exactly what would go.'),
      q('A file is somewhere below this folder. Which command finds it?', 2, ['pwd', 'cat', 'find'], 'find searches the folder and everything below it.'),
    ]),

  // ---------------------------------------------------------------- who may do what
  'use-sudo': u(
    ['Say which account you use', 'Understand "Permission denied"', 'Use sudo for one command'], ['make-files'],
    [
      i('Every command runs as somebody', 'A server has many accounts. Yours is ops. Programs have their own accounts too. What you may do depends on the account.'),
      i('root may do everything', 'root is the administrator. It can change and delete any file, also by mistake. So nobody should work as root all day.'),
      i('sudo is for one command', 'Put sudo in front of a command, and only this command runs as root. After it, you are yourself again. The server writes down who used it.', 'sudo'),
    ],
    [
      q('What does "Permission denied" mean?', 1, ['The server is broken', 'This account may not do that', 'The command does not exist'], 'The server works fine. It protects the file from your account.'),
      q('Who is root?', 0, ['The administrator account', 'The first folder', 'Any new user'], 'root may do anything. The first folder, /, is also called root, but that is something else.'),
      q('When do you use sudo?', 2, ['Always, to be safe', 'Never', 'Only for a command that needs it'], 'With fewer commands as root, a mistake does less harm.'),
    ]),
  'number-permissions': u(
    ['Read rw-r--r-- without fear', 'Turn rights into three digits', 'Make a script run'], ['use-sudo'],
    [
      i('Three audiences', 'Each file has rules for three audiences: the owner, the group, and everyone else. ls -l shows them in this order.'),
      i('Three rights', 'r means read, w means write, and x means run as a program. A minus sign means no. So rw-r--r-- says: the owner may read and write, and the others may only read.'),
      i('Add up the numbers', 'Read is 4, write is 2, run is 1. Add them for each audience. Read and write is 6. Read and run is 5. So 644 means 6 for the owner, 4 for the group, 4 for everyone else.', 'chmod'),
    ],
    [
      q('What may the owner do with mode 600?', 0, ['Read and write', 'Only read', 'Everything, and others may read'], '6 is 4 plus 2, read and write. The two zeros give the others nothing.'),
      q('Which number is read and run?', 1, ['6', '5', '3'], 'Read is 4 and run is 1. Together 5.'),
      q('A script answers "Permission denied" when you start it. What is missing?', 2, ['r', 'w', 'x'], 'x allows a file to run as a program.'),
    ]),
  permissions: u(
    ['Give one program access to a secret file', 'Change the group of a file', 'Prove that others stay out'], ['number-permissions', 'use-sudo'],
    [
      i('Programs have accounts too', 'The payments program does not run as you or as root. It has its own account, called payments. So if somebody attacks the program, they only get the rights of that account.'),
      i('Share through a group', 'You want root to own the file and one program to read it. So you give the file to the group of that program, and let the group read.', 'chown'),
      i('Give the smallest right that works', 'The program only reads the file, so it gets read and nothing more. Engineers call this "least privilege". 777 would also make it work, but it opens the secret to everybody.'),
    ],
    [
      q('The file is root:root with mode 600. Can the account payments read it?', 1, ['Yes', 'No', 'Only at night'], 'Only the owner, root, has rights here.'),
      q('You want owner read and write, group read, others nothing. Which mode?', 2, ['777', '644', '640'], '6 for the owner, 4 for the group, 0 for the rest.'),
      q('Why not use 777?', 0, ['Every account could read and change the secret', 'It is too slow', 'The service would not start'], 'It would work, and that is the danger. Nobody notices until it is too late.'),
    ]),

  // ---------------------------------------------------------------- programs
  'look-at-programs': u(
    ['List what runs on a server', 'Find one program by its name', 'Stop exactly that program'], ['search-text'],
    [
      i('A running program is a process', 'One program can run several times. Each running copy is a process, and each process has its own number, the PID.'),
      i('ps shows the list', 'ps aux shows every process: who started it, its PID and its command. The list is long, so you search in it.', 'ps'),
      i('kill is a request', 'kill sends a message: please stop. The program can save its work and close. Only kill -9 ends it by force, and you use that as the last way.', 'kill'),
    ],
    [
      q('What is a PID?', 0, ['The number of a running process', 'The password of a program', 'The size of a file'], 'You use the PID to say exactly which process you mean.'),
      q('What does kill do without options?', 1, ['Deletes the program from the disk', 'Asks the process to stop', 'Restarts the server'], 'The program stays installed. Only the running copy stops.'),
      q('What do you do before you stop a program at work?', 2, ['Reboot', 'Use kill -9', 'Find out what it is and who needs it'], 'It may be the database of somebody else.'),
    ]),
  'start-stop': u(
    ['Start and stop a service', 'Test it with a real request', 'Make it start after a reboot'], ['use-sudo', 'look-at-programs'],
    [
      i('What is a service?', 'A service is a program that runs in the background all the time, such as a website or a database. Nobody has to sign in to keep it running.'),
      i('systemctl controls services', 'status looks, start switches on, stop switches off, restart does both. Looking is free. Changing needs sudo.', 'systemctl-status'),
      i('Now is not the same as always', 'start works until the next reboot. enable puts the service on the list that starts at boot. You nearly always want both.', 'systemctl-enable'),
    ],
    [
      q('A service runs now. Will it run after a reboot?', 2, ['Yes, always', 'No, never', 'Only if it is enabled'], 'Running now and starting at boot are two separate settings.'),
      q('Which command is safe at any time, because it only looks?', 0, ['systemctl status', 'systemctl stop', 'systemctl restart'], 'status never changes anything.'),
      q('How do you prove that a website service works?', 1, ['Its name is in the list', 'Request a page with curl', 'Restart it twice'], 'A running program can still give wrong answers. Ask it like a visitor would.'),
    ]),
  'ask-website': u(
    ['Explain what a port is', 'Read an HTTP status code', 'Say which page is broken, and why'], ['start-stop'],
    [
      i('One address, many doors', 'A server has one address and many ports. A port is like a numbered door. Each program listens at its own door. Websites often use 80 and 443, and test sites use others, such as 8000.', 'ss'),
      i('curl is a browser for the command line', 'It asks for a page and prints the answer as text. It is better than a browser for testing, because it hides nothing.', 'curl'),
      i('The first digit tells the story', 'Codes that begin with 2 are good. Codes with 4 mean that the request is wrong, such as 404 for a page that does not exist. Codes with 5 mean that the server failed.'),
    ],
    [
      q('A page answers 500. Who has the problem?', 1, ['The visitor', 'The server', 'Nobody'], 'Codes from 500 up mean that the server tried and failed.'),
      q('A page answers 404. What is true?', 0, ['The server works, but the page does not exist', 'The server is off', 'The password is wrong'], 'You got an answer, so the server is on.'),
      q('What is a port?', 2, ['A file', 'An account', 'A numbered door to one program'], 'The address finds the server, and the port finds the program.'),
    ]),
  'broken-service': u(
    ['Find the cause in the message of a service', 'Change one line in a settings file', 'Restart, test, and enable'], ['start-stop', 'use-sudo', 'ask-website'],
    [
      i('Read before you restart', 'A program that stops usually says why. If you restart without reading, it stops again for the same reason, and you lose time.', 'systemctl-status'),
      i('Settings live in a file', 'A program reads its settings when it starts: its port, the address of its database, and so on. If one name is wrong, it cannot start. After a change, it must start again to read the file.', 'nano'),
      i('What changed last?', 'This service worked yesterday. So ask what is different today. A new version, called a release, is the most common answer.'),
    ],
    [
      q('A service is down. What is your first step?', 2, ['Restart the server', 'Install it again', 'Read its status and messages'], 'The message often names the exact problem.'),
      q('You changed the settings file. Why does nothing happen?', 0, ['The program reads the file only when it starts', 'The file is too small', 'You need a new server'], 'Restart the service so that it reads the new text.'),
      q('It worked yesterday and fails today. What do you ask?', 1, ['Who wrote Linux?', 'What changed since yesterday?', 'How old is the server?'], 'Most failures follow a change.'),
    ]),
  'port-conflict': u(
    ['See which program uses a port', 'Find out what a strange process is', 'Free the port without harming others'], ['ask-website', 'look-at-programs', 'start-stop'],
    [
      i('One port, one program', 'Two programs cannot listen at the same door. The second one gets the error "address already in use" and stops.'),
      i('ss shows who is at the door', 'sudo ss -tlnp lists every open port with the program and its PID. Without sudo, you do not see the names of other people’s programs.', 'ss'),
      i('Find out, then act', 'The program on the port may be important. Look at its command and its owner first. Then ask it to stop, and only that one.', 'ps'),
    ],
    [
      q('What does "address already in use" mean?', 1, ['The website is popular', 'Another program has this port', 'The password is used twice'], 'Only one program can listen on a port.'),
      q('Why use sudo with ss -tlnp?', 0, ['To see the names of all programs', 'To open the port', 'To make it faster'], 'An ordinary account only sees its own program names.'),
      q('You found the program on the port. What next?', 2, ['kill -9 at once', 'Reboot', 'Look at what it is and who started it'], 'Then you can decide whether it may stop.'),
    ]),

  // ---------------------------------------------------------------- investigate
  'first-login': u(
    ['Explore a server that nobody explained to you', 'Find which account runs a program', 'Write a short report'], ['look-at-programs', 'search-text', 'make-files'],
    [
      i('Ask the server, not the people', 'Documents get old. The server itself always tells the truth: what runs, as which account, and from which files.'),
      i('A command line holds clues', 'ps shows how a program was started. Often the path of its settings file is in that line. So one command gives you two answers.', 'ps'),
      i('Look, write, and change nothing', 'On your first visit you only read. You save facts with > and >>, so that others can use them. > starts a file and >> adds to it.', 'redirect'),
    ],
    [
      q('What is the difference between > and >>?', 0, ['> replaces the file, >> adds to it', 'They are the same', '>> is faster'], 'Use >> when the file already has something that you want to keep.'),
      q('Where do most Linux programs keep their settings?', 1, ['/home', '/etc', '/tmp'], '/etc holds settings. /home holds the files of people.'),
      q('What should you change on the first visit?', 2, ['The password of root', 'The slowest program', 'Nothing'], 'First understand. Then plan. Then change.'),
    ]),
  'read-logs': u(
    ['Read a line of a web server log', 'Pick one word out of every line', 'Find the page that fails most'], ['chain-commands', 'ask-website'],
    [
      i('A log is a diary', 'The web server writes one line for each request: who asked, when, for which page, and which status code it gave. Nobody has to watch, because it is all written down.'),
      i('awk picks one word', 'awk splits a line at the spaces. $1 is the first word, $7 is the seventh. So awk can print only the page, or only the lines with a code of 500 or more.', 'cut-awk'),
      i('Then use the chain you know', 'sort, uniq -c, sort -rn and head give you the most common value. It is the same chain as with the shop sales.', 'sort-uniq'),
    ],
    [
      q('In awk, what is $7?', 1, ['Seven dollars', 'The seventh word of the line', 'The first seven lines'], 'awk counts the words, from 1.'),
      q('Which lines interest you when a server fails?', 2, ['Code 200', 'Code 301', 'Code 500 and above'], 'These are the requests where the server failed.'),
      q('Why count instead of reading?', 0, ['The most common failure shows up at once', 'Counting repairs the server', 'Logs cannot be read'], 'Four hundred lines become one clear answer.'),
    ]),
  'compare-configs': u(
    ['Explain staging and production', 'Compare two files in one second', 'Change one line and keep a way back'], ['broken-service'],
    [
      i('Two copies of the same system', 'Production is the live system for customers. Staging is a practice copy. Changes are tested in staging first. The program is the same, but the settings differ.'),
      i('diff shows only the differences', 'Two files with a hundred lines each are hard to compare by eye. diff prints only the lines that differ. < is the first file and > is the second.', 'diff'),
      i('Not every difference is wrong', 'Production should have its own name and its own log level. So you read each difference and ask: is this one on purpose?'),
    ],
    [
      q('In the answer of diff, what does a line with > mean?', 1, ['It is from the first file', 'It is from the second file', 'It is an error'], '< is the first file you named and > is the second.'),
      q('It works in staging but not in production. What do you compare first?', 0, ['The settings', 'The price', 'The colour of the website'], 'The program is the same, so the settings are the likely cause.'),
      q('Why not copy the staging file over the production file?', 2, ['It is too large', 'diff forbids it', 'Production needs its own values'], 'You would fix one line and break the others.'),
    ]),

  // ---------------------------------------------------------------- git
  'git-look': u(
    ['Explain what Git is for', 'Read the history of a project', 'See who changed a line'], ['move-around', 'read-files'],
    [
      i('Git remembers every version', 'Without Git, people save files as final, final2 and final-new. Git keeps one folder and remembers every version of it. You can always go back.'),
      i('A commit is one saved change', 'Each commit has an author, a date, a message and the exact lines that changed. Together they are the history. A folder with such a history is called a repository.', 'git-log'),
      i('Red is old, green is new', 'Git shows a change as two lines: one with a minus sign, the old text, and one with a plus sign, the new text.'),
    ],
    [
      q('What is a commit?', 0, ['One saved change with a message', 'A copy of the server', 'A password'], 'Commits are the steps of the history.'),
      q('Does git log change the project?', 1, ['Yes', 'No, it only reads', 'Only with sudo'], 'Reading the history is always safe.'),
      q('What does a line with + mean in git show?', 2, ['A mistake', 'An old line', 'A new line'], 'Plus was added and minus was removed.'),
    ]),
  'git-first-change': u(
    ['Work on your own branch', 'Save a change with a clear message', 'Leave the main version safe'], ['git-look', 'make-files'],
    [
      i('A branch is your own copy of the line', 'Everybody shares the branch main. You make your own branch and change things there. main stays the same until your change is checked.', 'git-branch'),
      i('Saving has two parts', 'git add picks the files that belong together. git commit saves them with a message. So one commit is one clear idea, even when you changed more.', 'git-commit'),
      i('Write for the next person', 'A message like "fix" helps nobody. "Correct the support email address" tells the whole story in five words.'),
    ],
    [
      q('Why do you not work on main directly?', 1, ['main is read-only', 'Others use it, so a change should be checked first', 'main is slow'], 'A branch gives your team time to look.'),
      q('What does git add do?', 0, ['Picks changes for the next commit', 'Uploads the project', 'Adds a new user'], 'git commit then saves what you picked.'),
      q('Which is the best commit message?', 2, ['update', 'asdf', 'Correct the support email address'], 'It says what changed. Nobody has to open the files to understand it.'),
    ]),

  // ---------------------------------------------------------------- scripts
  'first-script': u(
    ['Write a script and run it', 'Use a word that the user types', 'End with the right exit code'], ['number-permissions', 'chain-commands'],
    [
      i('A script is a list of commands', 'You put the commands that you already know into a file, one on each line. Then the server runs them in order, always in the same way.', 'script'),
      i('A variable is a box with a name', '$1 is a special one: the first word that somebody types after the script name. So one script can greet Ana, Ben and everyone else.', 'variables'),
      i('Programs talk in numbers', 'Every command leaves an exit code. 0 means it worked. Any other number means it failed. People read the text and programs read the number.', 'exit-code'),
    ],
    [
      q('What is $1 in a script?', 0, ['The first word after the script name', 'The price', 'The first line of the file'], 'In hello.sh Ana, $1 is Ana.'),
      q('Which exit code means success?', 1, ['1', '0', '100'], 'Zero means: no problems.'),
      q('What must you do before ./hello.sh works?', 2, ['Reboot', 'Rename it', 'Give it the x permission'], 'chmod +x makes the file a program.'),
    ]),
  'repeat-work': u(
    ['Write a for loop', 'Test a loop before it changes anything', 'Handle many files in one line'], ['first-script', 'tidy-files'],
    [
      i('Say it once, do it many times', 'for f in *.conf means: take each .conf file, one after the other, and call it f. Between do and done you write what to do with it.'),
      i('Print before you act', 'First let the loop only print the names with echo. If the list is right, replace echo with the real command. This habit prevents bad days.'),
      i('Quotes keep a name together', 'A file name can have a space in it. "$f" with quotes stays one name. $f without quotes may become two.', 'variables'),
    ],
    [
      q('What is $f inside the loop?', 1, ['All files', 'The current file', 'The number of files'], 'It changes each time the loop goes round.'),
      q('What do you do before you run a loop that changes files?', 0, ['Run it with echo first', 'Run it twice', 'Use sudo'], 'You see what it would touch, and nothing changes.'),
      q('Where does the work of a loop stand?', 2, ['Before for', 'After done', 'Between do and done'], 'Everything between them runs once for each file.'),
    ]),

  // ---------------------------------------------------------------- on call
  'disk-full': u(
    ['Find what fills a disk', 'Free space without losing data', 'Explain why a deleted file can still use space'], ['broken-service', 'look-at-programs'],
    [
      i('A full disk stops everything', 'Programs write all the time: data, logs, small working files. When there is no space, they fail with strange errors. So "is the disk full?" is an early question in any incident.', 'df'),
      i('Know what you may touch', 'Logs are diaries. You can empty an old one. Data, such as orders, may be the only copy. Never free space by deleting data.', 'truncate'),
      i('An open file does not let go', 'If a program has a file open and you delete it, the name is gone but the space is not. The space comes back when the program closes the file. Restarting it does that.', 'lsof'),
    ],
    [
      q('You deleted a huge log, but the disk is still full. Why?', 1, ['rm is slow', 'A program still has the file open', 'The disk is broken'], 'The space is freed when the program closes the file.'),
      q('What is the safest way to free space from a log in use?', 0, ['Empty it with truncate', 'Delete it', 'Unplug the disk'], 'The file stays, so the program can keep writing.'),
      q('Which of these must you never delete to free space?', 2, ['An old debug log', 'A temporary file', 'The only copy of the orders'], 'Space can be bought. Lost data cannot.'),
    ]),
  'stuck-job': u(
    ['Explain what a lock file is', 'Stop a process that ignores you', 'Clean up what it left behind'], ['look-at-programs', 'start-stop'],
    [
      i('A lock says: I am at work', 'Two copies of the same job could damage the data. So the first copy makes a small lock file. The next copy sees it and does not start.'),
      i('Ask first, then use force', 'kill asks, and a healthy program stops cleanly. If it hangs so badly that it does not listen, kill -9 ends it at once.', 'kill'),
      i('Force leaves things behind', 'After kill -9 a program cannot clean up. Its lock file is still there, and it lies: nobody is at work. Remove it only when you are sure that the process is gone.'),
    ],
    [
      q('Why does the new job refuse to start?', 0, ['It finds a lock file', 'It is too old', 'It has no name'], 'It believes that another copy is still at work.'),
      q('When is kill -9 right?', 2, ['Always', 'Never', 'When the program ignored a normal kill'], 'It gives the program no chance to save or clean up.'),
      q('What do you check before you delete a lock file?', 1, ['Its size', 'That the process is really gone', 'The weather'], 'If it still runs, two copies could work at the same time.'),
    ]),
  'proxy-502': u(
    ['Explain what a reverse proxy does', 'Find which side of a 502 is broken', 'Change nginx without an outage'], ['ask-website', 'port-conflict', 'compare-configs'],
    [
      i('A receptionist for websites', 'nginx stands in front. It receives every visitor and passes the request to the right program behind it. This is called a reverse proxy.'),
      i('502 means: no good answer from behind', 'nginx itself works, or you would not see a 502. It could not reach the program behind it. So look at that connection: which address, which port, and who listens there.'),
      i('Test, then reload', 'nginx -t checks the settings file for mistakes. reload loads the new settings without cutting off visitors. restart would stop nginx for a moment.', 'reload'),
    ],
    [
      q('You see 502 from nginx. What works for sure?', 0, ['nginx itself', 'The shop program', 'The database'], 'nginx sent you the 502, so nginx is alive.'),
      q('Why run nginx -t before a reload?', 1, ['It is faster', 'It finds mistakes before they go live', 'It restarts the server'], 'A typing mistake would otherwise hit every visitor.'),
      q('What is the difference between reload and restart?', 2, ['None', 'reload deletes the settings', 'reload does not interrupt visitors'], 'With reload, the service never stops.'),
    ]),
  'name-resolution': u(
    ['Explain what DNS does', 'See the address that a program really gets', 'Find an old entry that hides the right one'], ['ask-website', 'broken-service'],
    [
      i('Names for people, numbers for computers', 'You write db.internal.example. The computer needs an address such as 10.20.3.7. DNS is the phone book that turns the name into the address.', 'dig'),
      i('A private list comes first', 'Linux reads the file /etc/hosts before it asks DNS. If a name is in there, DNS is not asked. An old line there can win against the right answer.'),
      i('Ask like a program asks', 'dig asks DNS directly. getent hosts asks in the same way as programs do, with /etc/hosts first. If the two answers differ, you know where to look.'),
    ],
    [
      q('What does DNS do?', 1, ['Encrypts traffic', 'Turns a name into an address', 'Stores files'], 'It is the phone book of the network.'),
      q('dig gives the right address, but programs get the old one. Where do you look?', 0, ['/etc/hosts', '/home', 'The log of nginx'], 'Linux reads /etc/hosts before it asks DNS.'),
      q('Why delete the old line and not correct it?', 2, ['Correcting is forbidden', 'It saves space', 'It would be wrong again at the next move'], 'DNS is the one place where the address should be.'),
    ]),

  // ---------------------------------------------------------------- access
  'user-access': u(
    ['Close every way in for one account', 'Create an account with only what it needs', 'Install an SSH key with safe rules'], ['use-sudo', 'number-permissions', 'permissions'],
    [
      i('An account has more than one door', 'A person can come in with a password or with an SSH key. If you only lock the password, the key still works. Close them all.'),
      i('A key has two halves', 'The private half stays on the person’s laptop. The public half goes onto the server, into the file authorized_keys. The server lets in whoever holds the private half.'),
      i('Groups carry rights', 'You rarely give rights to one person. You put the person into a group. Somebody who leaves the group sudo is no longer an administrator.', 'id-usermod'),
    ],
    [
      q('You locked the password of an account. Can the person still come in?', 1, ['No', 'Yes, with an SSH key', 'Only on Mondays'], 'A key works without the password.'),
      q('Which half of an SSH key goes onto the server?', 0, ['The public half', 'The private half', 'Both'], 'The private half must never leave the laptop.'),
      q('A new colleague needs the platform files. What do you do?', 2, ['Give them root', 'Share your password', 'Add them to the group platform'], 'They get exactly what the job needs, and you can take it back easily.'),
    ]),
  'ssh-hardening': u(
    ['Explain why passwords are weak for SSH', 'See the rules that SSH really uses', 'Change SSH without locking yourself out'], ['user-access', 'compare-configs'],
    [
      i('Robots try passwords all day', 'Every server on the internet gets thousands of guesses each day. A key is far too long to guess. So servers allow keys only, and never root.'),
      i('The first rule wins', 'If a rule stands twice in the SSH settings, SSH uses the first one. A good rule at the end of the file can have no effect at all.'),
      i('Ask SSH, then test, then reload', 'sshd -T prints the rules in use. sshd -t checks the file for mistakes. reload keeps your own connection open, so you can still repair a mistake.', 'sshd'),
    ],
    [
      q('The file has "yes" at the top and "no" at the end. Which counts in SSH?', 0, ['The first', 'The last', 'Both'], 'SSH uses the first value that it finds.'),
      q('How do you see the rules that are really used?', 2, ['Read the file', 'Ask a colleague', 'sudo sshd -T'], 'The program knows what it uses. A file can fool you.'),
      q('Why keep your own session open while you change SSH?', 1, ['It is faster', 'You can repair a mistake that blocks new sign-ins', 'SSH needs two sessions'], 'A reload does not close sessions that are open.'),
    ]),

  // ---------------------------------------------------------------- run
  'systemd-unit': u(
    ['Write a unit file', 'Run a program under its own account', 'Let it restart after a crash'], ['start-stop', 'use-sudo', 'number-permissions'],
    [
      i('Who looks after your program?', 'If you start a program by hand, it ends when you sign out. systemd is the part of Linux that looks after services. It starts them at boot and again after a crash.'),
      i('A unit file is the instruction', 'It is a short text file: what to start, as which account, and what to do when it stops. It has three parts: Unit, Service and Install.', 'unit-file'),
      i('Never as root', 'If the program has a security hole, an attacker gets the rights of its account. With its own small account, the damage stays small.'),
    ],
    [
      q('Why does a program started by hand stop when you sign out?', 1, ['It is tired', 'It belongs to your session', 'Linux deletes it'], 'A service belongs to the system and not to your session.'),
      q('You wrote a new unit file. What comes next?', 0, ['systemctl daemon-reload', 'A reboot', 'Nothing'], 'systemd reads new files only when you tell it to.'),
      q('What does Restart=on-failure do?', 2, ['Restarts every night', 'Prevents crashes', 'Starts the program again after a crash'], 'The service comes back in seconds, also at 3 in the morning.'),
    ]),
  'git-undo-release': u(
    ['Find the change that broke something', 'Undo only that change', 'Share the repair with your team'], ['git-first-change', 'broken-service'],
    [
      i('Undo one step, keep the rest', 'The bad change is not the newest one. If you go back in time, you also lose the good work that came later. git revert undoes only the one that you name.', 'git-revert'),
      i('History stays complete', 'revert does not erase the bad change. It adds a new one that does the opposite. Everybody can later see what happened.'),
      i('Your copy and the shared copy', 'A commit first exists only on your machine. git push sends it to the shared place. Until then your team does not have it, and the next release would break again.', 'git-push'),
    ],
    [
      q('What does git revert do?', 0, ['Adds a new commit that does the opposite', 'Deletes the history', 'Goes back to the first version'], 'The old commit stays visible.'),
      q('You repaired it on the server but did not push. What can happen?', 2, ['Nothing', 'Git deletes the server', 'The next release brings the fault back'], 'The shared version still has the mistake.'),
      q('Payments fail since 10:00. How do you find the cause?', 1, ['Read every file', 'Look at the changes from around 10:00', 'Ask the customers'], 'git log shows the changes in order with their times.'),
    ]),

  // ---------------------------------------------------------------- recovery
  'backup-timer': u(
    ['Start a job every night with a systemd timer', 'Run it once by hand as a test', 'Prove that the backup exists'], ['systemd-unit', 'first-script'],
    [
      i('A backup that fails quietly is the worst', 'This one failed for two months, and nobody knew. So you do not stop at "it is planned". You run it and look at the file.'),
      i('Two files: what and when', 'The .service file says what to run. The .timer file with the same name says when. You switch on the timer, and the timer starts the service.', 'timer'),
      i('What if the server was off?', 'If the server sleeps at 02:00, the backup would be missed. Persistent=true runs it at the next start instead.'),
    ],
    [
      q('Which of the two do you enable?', 1, ['The service', 'The timer', 'The script'], 'The timer is the clock. It starts the service.'),
      q('What proves that a backup works?', 2, ['The timer is green', 'Nobody complained', 'The file is there, and you can restore it'], 'A plan is not a backup. Only a file that works is.'),
      q('What does Type=oneshot mean?', 0, ['It runs once and ends', 'It runs all the time', 'It runs only one time ever'], 'The job does its work and stops until the next time.'),
    ]),
  'restore-backup': u(
    ['Check a backup with its checksum', 'Restore in a safe order', 'Say how much data is missing'], ['backup-timer', 'permissions'],
    [
      i('The newest is not always good', 'A backup can be broken too, for example when the disk was full. Test it before you trust it.'),
      i('A checksum is a fingerprint', 'It is a short text made from a file. If one letter in the file changes, the fingerprint changes. Compare the saved one with a new one, and you know whether the file is whole.', 'sha256sum'),
      i('Safe order', 'Stop the program, keep the damaged file, copy the good one, fix the owner, start, and prove it. Keep the damaged file, because it may hold entries that no backup has.'),
    ],
    [
      q('What does a checksum that does not match tell you?', 0, ['The file changed or is damaged', 'The file is old', 'The password is wrong'], 'The smallest change gives a new fingerprint.'),
      q('Why stop the program before you replace its file?', 1, ['To save power', 'So that nobody writes during the copy', 'It is not needed'], 'Two writers at the same time damage the file again.'),
      q('You restored the backup from yesterday. What do you tell the team?', 2, ['All is well', 'Nothing', 'That the entries since that backup are missing'], 'An honest report lets others repair the gap.'),
    ]),

  // ---------------------------------------------------------------- automate
  'health-script': u(
    ['Check many servers with one script', 'Give a pipeline an answer it understands', 'Notice a server that answers but is sick'], ['first-script', 'repeat-work', 'ask-website'],
    [
      i('Who reads your script?', 'A pipeline is a robot that puts new versions online. It does not read "all good" on the screen. It only looks at the exit code: 0 to go on, and anything else to stop.', 'exit-code'),
      i('An answer is not always good', 'A server can answer 503, which means "not ready". For curl, that is a normal answer. With -f, curl counts such codes as a failure.', 'curl'),
      i('Remember one failure', 'The script checks all servers. If one is sick, it sets failed=1 and goes on. At the end it leaves with that number. So you see every result, and the robot gets one clear answer.'),
    ],
    [
      q('One of three servers is sick. Which exit code is right?', 1, ['0', '1', '3 out of 3'], 'Anything but 0 stops the release. That is what you want.'),
      q('What does -f change in curl?', 0, ['Codes like 503 count as a failure', 'It is faster', 'It hides the address'], 'Without -f, an error page looks like success.'),
      q('Why does the script not stop at the first sick server?', 2, ['It cannot', 'It would be slower', 'You want to see the state of all of them'], 'One run then gives you the full picture.'),
    ]),
  'safe-deploy': u(
    ['Switch between versions with a link', 'Test a new version right after the switch', 'Go back without a human'], ['health-script', 'systemd-unit'],
    [
      i('Keep every version', 'Each version has its own folder. A link called current points to the one in use. To change the version, you only change where the link points. Going back takes one second.', 'ln'),
      i('Ask it, then trust it', 'After the switch, the script asks the program for its health. A good answer means done. A bad answer means back to the old one.'),
      i('Plan the way back first', 'The script saves the old version before it changes anything. If you think about the way back only when it is needed, it is too late.'),
    ],
    [
      q('What is the link called current for?', 0, ['It points to the version in use', 'It is a backup', 'It counts versions'], 'Change the link, and the program starts from another folder.'),
      q('When does the script save the old version?', 2, ['After a failure', 'Never', 'Before it changes anything'], 'After the switch, the old value is already gone.'),
      q('The new version fails its check, and the script goes back. Which exit code?', 1, ['0, because the shop works', '1, because the release failed', 'None'], 'The shop is fine, but somebody must look at the new version.'),
    ]),

  // ---------------------------------------------------------------- incidents
  'leaked-key': u(
    ['Act in the right order after a leak', 'Replace a secret', 'Keep secrets out of Git'], ['git-first-change', 'permissions', 'start-stop'],
    [
      i('Git never forgets', 'If you delete a file in a new commit, the old commit still has it. Everyone with a copy of the project has the secret. So deleting is not enough.'),
      i('Change the lock first', 'A leaked key is harmless only when it opens nothing. So make a new key first, and let the program use it. Clean up after that.', 'secrets'),
      i('Tell Git what to ignore', 'The file .gitignore lists names that Git must never save. Put .env there, and nobody can add it again by mistake.', 'gitignore'),
    ],
    [
      q('A key was in Git for nine days. What comes first?', 1, ['Delete the file', 'Replace the key', 'Write a message'], 'While the old key works, anybody who has it can use it.'),
      q('You deleted the file and made a commit. Is the secret gone?', 0, ['No, the history still has it', 'Yes', 'Only with sudo'], 'Old commits stay, and so do all the copies.'),
      q('What does .gitignore do?', 2, ['Deletes files', 'Hides files from thieves', 'Tells Git which files never to add'], 'It prevents the next mistake. It does not repair the last one.'),
    ]),
  'night-incident': u(
    ['Follow a request until it breaks', 'Handle several faults, one by one', 'Write a short report without blame'], ['disk-full', 'proxy-502', 'permissions', 'stuck-job'],
    [
      i('Start where the customer stands', 'Ask for the page first. Then follow the request: the proxy, the program, the disk, the files. The first place that fails is your next target.'),
      i('One fix, then look again', 'After a fix the message often changes. That is progress and not a new disaster. Read it as carefully as the first one.', 'journalctl'),
      i('A report helps the next person', 'Write what the cause was, how you fixed it, and how to prevent it. Do not write whose fault it was. People hide mistakes when they fear blame.'),
    ],
    [
      q('You fixed one problem, and now there is a different error. What does it mean?', 0, ['You moved forward. Read the new message.', 'You made it worse. Undo everything.', 'The server must be replaced'], 'Faults often hide behind each other.'),
      q('What goes into the incident report?', 2, ['Who is guilty', 'Nothing, it is fixed', 'Cause, fix and prevention'], 'The goal is that it does not happen again.'),
      q('What do you check at the very end?', 1, ['Your emails', 'The page, as a customer sees it', 'The list of all files'], 'It is fixed only when the customer can use it again.'),
    ]),

  // ---------------------------------------------------------------- Azure labs
  'account-safety': u(
    ['Protect an account with MFA', 'Work with an account that has limited rights', 'Get an email before costs grow'], ['use-sudo', 'permissions'],
    [
      i('The first account is too powerful', 'The account that opens an Azure subscription can do everything, like root on Linux. You protect it, then make a second one for daily work.'),
      i('Two kinds of roles', 'Entra roles control people and sign-in. Azure roles control the things that you build, such as servers and storage. A person can have one, both or none.'),
      i('A budget is an alarm, not a brake', 'It sends an email when you reach a limit. It does not switch anything off. Only you stop the cost, by deleting what you built.'),
    ],
    [
      q('Your budget reaches 100%. What does Azure switch off?', 2, ['Every server', 'The newest resource', 'Nothing'], 'A budget only sends emails. Costs go on until you delete things.'),
      q('What does MFA add to a password?', 0, ['A second proof, such as your phone', 'A longer password', 'A second password'], 'A stolen password alone is then not enough.'),
      q('Why not use the first account every day?', 1, ['It is slower', 'A mistake or a theft would have full power', 'Microsoft forbids it'], 'It is the same idea as not working as root.'),
    ]),
  'private-storage': u(
    ['Create storage that is closed to the public', 'Give access to a person and not to a key', 'Bring back a deleted file'], ['account-safety', 'permissions', 'ask-website'],
    [
      i('Managing is not reading', 'Azure separates two rights. One lets you manage the storage, for example delete all of it. The other lets you open the files inside. You can have the first and still not read one file.'),
      i('Why people and not keys', 'An account key opens everything, and nobody can see who used it. A person signs in with a name. You can see who did what, and take away access from one person.'),
      i('Private by default', 'You close public access when you create the storage. Then you test it like a stranger: ask for the file without signing in, and expect an error.'),
    ],
    [
      q('You can delete the storage account but cannot open a file in it. Why?', 1, ['The file is broken', 'Reading data needs its own role', 'You need a faster connection'], 'Management and data are separate rights in Azure.'),
      q('You ask for the file without signing in and get an error. Is that good?', 0, ['Yes, strangers must stay out', 'No, the lab failed', 'It does not matter'], 'Here an error is the proof that it works.'),
      q('What does soft delete give you?', 2, ['More space', 'Faster deletes', 'Some days to bring a deleted file back'], 'After these days the file is gone for good.'),
    ]),
  'linux-web-server': u(
    ['Build a small network with a server in it', 'Open only the ports that are needed', 'Delete everything and build it again'], ['account-safety', 'broken-service', 'port-conflict', 'user-access'],
    [
      i('A server needs a place', 'In the cloud you first make a private network, then a part of it called a subnet. The server stands in the subnet. A public address lets visitors reach it.'),
      i('The security group is the doorman', 'It has a list of rules with numbers. Azure reads them from the lowest number and stops at the first one that fits. Web traffic is open to all, and SSH only to your own address.'),
      i('A recipe, not a meal', 'cloud-init sets up the server at its first start. Terraform describes everything in a file. So you can delete it tonight and have the same thing again tomorrow, and you pay nothing in between.'),
    ],
    [
      q('Two rules fit the same traffic: 200 Deny and 310 Allow. What happens?', 0, ['It is blocked', 'It is allowed', 'Azure asks you'], 'The lowest number is read first, and the first match decides.'),
      q('Who may reach port 22, SSH, in this lab?', 1, ['Everybody', 'Only your own address', 'Nobody'], 'Robots try every open SSH port. Do not give them a door.'),
      q('You stop the server but do not delete it. What can still cost money?', 2, ['Nothing', 'The web page', 'Its disk and its public address'], 'Delete the whole group after the lab.'),
    ]),
};
