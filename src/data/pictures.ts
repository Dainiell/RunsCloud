/** Pictures are drawn from data, so they follow the colour mode, stay sharp, and can be read aloud. */
export const icons = {
  file: 'M12 5h16l8 8v30H12zM28 5v8h8M18 22h12M18 29h12M18 36h8',
  folder: 'M5 12h14l4 5h20v23H5z',
  disk: 'M8 12c0-9 32-9 32 0v24c0 9-32 9-32 0zM8 12c0 9 32 9 32 0M8 24c0 9 32 9 32 0',
  server: 'M7 7h34v14H7zM7 27h34v14H7zM13 14h4M13 34h4M27 14h8M27 34h8',
  person: 'M24 6a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM8 42c0-18 32-18 32 0z',
  lock: 'M10 21h28v21H10zM16 21v-6c0-11 16-11 16 0v6M24 29v6',
  key: 'M15 15a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM24 24h19v7M35 24v6',
  gear: 'M37.6 20.6L42.8 21.0L42.8 27.0L37.6 27.4L36.0 31.2L39.4 35.2L35.2 39.4L31.2 36.0L27.4 37.6L27.0 42.8L21.0 42.8L20.6 37.6L16.8 36.0L12.8 39.4L8.6 35.2L12.0 31.2L10.4 27.4L5.2 27.0L5.2 21.0L10.4 20.6L12.0 16.8L8.6 12.8L12.8 8.6L16.8 12.0L20.6 10.4L21.0 5.2L27.0 5.2L27.4 10.4L31.2 12.0L35.2 8.6L39.4 12.8L36.0 16.8zM24 18a6 6 0 1 1 0 12 6 6 0 0 1 0-12z',
  service: 'M6 8h36v32H6zM6 16h36M19 22l10 6-10 6z',
  clock: 'M24 6a18 18 0 1 1 0 36 18 18 0 0 1 0-36zM24 13v11l8 5',
  port: 'M7 10h34v28H7zM16 38v-10h16v10M20 28v-6M28 28v-6',
  globe: 'M24 6a18 18 0 1 1 0 36 18 18 0 0 1 0-36zM6 24h36M24 6c-11 11-11 25 0 36M24 6c11 11 11 25 0 36',
  branch: 'M14 6a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM14 32a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM35 12a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM14 16v16M35 22c0 8-21 4-21 10',
  link: 'M20 28l8-8M22 14l4-4c9-9 21 3 12 12l-4 4M26 34l-4 4c-9 9-21-3-12-12l4-4',
  shield: 'M24 5l16 6v12c0 10-7 17-16 20-9-3-16-10-16-20V11zM17 24l5 5 9-10',
  mail: 'M5 11h38v27H5zM5 13l19 15 19-15',
  box: 'M24 5l17 9v20l-17 9-17-9V14zM7 14l17 9 17-9M24 23v20',
} as const;
export type Icon = keyof typeof icons;

/** A line may start with a mark: ! important, + new, - removed, ~ background. "=68" draws a bar that is 68% full. */
export type Panel = { icon: Icon; title: string; lines: string[] };
export type Node = { icon: Icon; name: string; note: string; state?: 'bad' | 'ok' };
export type Map = { caption: string; nodes: Node[] };

type N = [icon: Icon, name: string, note: string, state?: 'bad' | 'ok'];
const map = (caption: string, ...n: N[]): Map => ({ caption, nodes: n.map(([icon, name, note, state]) => ({ icon, name, note, state })) });

/** What the ticket tells you, as one picture. Red is the reported problem. A picture never shows a cause that the learner must find. */
export const missionMaps: Record<string, Map> = {
  'move-around': map('The file is inside a folder, inside a folder. You walk there step by step.', ['person', 'You', 'start at home'], ['folder', 'Folders', 'each holds more folders'], ['file', 'door-code.txt', 'somewhere in there']),
  'make-files': map('You sort your own home folder. Every file gets a place, a copy, or goes away.', ['file', 'Two loose files', 'in your home folder'], ['person', 'You', 'move, copy, delete'], ['folder', 'project', 'tidy, with a copy', 'ok']),
  'read-files': map('The list is long, but you need only two facts from it.', ['person', 'Visitors', 'sign the list'], ['file', 'visitors.txt', 'a long list'], ['mail', 'Two answers', 'how many, and who was last']),
  'search-text': map('One customer is hidden between many orders. A search shows only the right lines.', ['file', 'orders.txt', '90 orders'], ['gear', 'grep', 'keeps matching lines'], ['person', 'Rivera', 'waits on the phone']),
  'chain-commands': map('Each command does one small thing and passes its answer on.', ['file', 'sales.txt', 'one line for each sale'], ['gear', 'Sort and count', 'joined by pipes'], ['mail', 'One line', 'the best product']),
  'use-sudo': map('Everyone may read this file. Only the administrator may change it.', ['person', 'ops', 'this is you'], ['lock', '/etc/motd', 'belongs to root', 'bad'], ['key', 'sudo', 'one command as root']),
  'number-permissions': map('Three files, three different rules. You set each rule with three digits.', ['lock', 'diary.txt', 'only for you'], ['file', 'report.txt', 'all may read it'], ['gear', 'start.sh', 'must be able to run']),
  'look-at-programs': map('Two programs run. One was forgotten and one is important.', ['gear', 'counter.py', 'a forgotten test', 'bad'], ['person', 'You', 'find the right one'], ['disk', 'Database', 'must keep running', 'ok']),
  'start-stop': map('The program is installed, but it is switched off. Visitors find nobody at the door.', ['person', 'Visitors', 'open the site'], ['port', 'Port 8000', 'nobody answers', 'bad'], ['service', 'website', 'installed, but off']),
  'ask-website': map('Three pages on one server. You ask each one and note its code.', ['person', 'Users', 'say: it is broken'], ['globe', 'Three pages', 'which one is it?', 'bad'], ['file', 'codes.txt', 'your answer']),
  'git-look': map('Every change is kept with a name and a date. You read back until you find the right one.', ['file', 'menu.txt', 'tea has a wrong price', 'bad'], ['branch', 'Git history', 'who changed what, and when'], ['person', 'A name', 'somebody to ask']),
  'first-script': map('You type a name, the script checks it, and then it answers.', ['person', 'You', 'type a name'], ['file', 'hello.sh', 'you write it'], ['shield', 'An answer', 'a greeting, or a clear error']),
  'repeat-work': map('One loop takes each file in turn and makes a copy of it.', ['folder', 'Five settings files', 'no copies yet'], ['gear', 'A loop', 'the same work, five times'], ['shield', 'Five copies', 'safe before the change', 'ok']),
  'first-login': map('You can sign in, but nobody knows what runs here. You look, write it down, and change nothing.', ['person', 'You', 'sign in'], ['server', 'web-01', 'nobody documented it', 'bad'], ['file', 'report.txt', 'what you found']),
  'tidy-files': map('One folder receives everything. The finance job looks in another one.', ['folder', '/srv/dropbox', 'invoices, contracts, leftovers', 'bad'], ['person', 'You', 'sort the files'], ['folder', '/srv/finance', 'only invoices']),
  'read-logs': map('Every request leaves a line in the log. You turn thousands of lines into one answer.', ['person', 'Customers', 'send requests'], ['server', 'The site', 'some requests fail', 'bad'], ['file', 'access log', 'one line for each request']),
  'compare-configs': map('The same program runs in two places with two settings files. One line makes the difference.', ['file', 'Staging', 'works', 'ok'], ['branch', 'diff', 'what is different?'], ['file', 'Production', 'no email goes out', 'bad']),
  permissions: map('The service needs a secret file. It must be able to read it, and nobody else should.', ['service', 'payments', 'cannot start', 'bad'], ['lock', 'db.conf', 'who may read it?'], ['person', 'Other accounts', 'must stay out']),
  'broken-service': map('Customers reach the service through one port. Nothing answers there.', ['person', 'Customers', 'want to pay'], ['port', 'Port 8080', 'connection refused', 'bad'], ['service', 'checkout-api', 'down since the release', 'bad']),
  'port-conflict': map('Only one program can listen on a port. Somebody else was first.', ['service', 'inventory-api', 'cannot start', 'bad'], ['port', 'Port 8080', 'already taken'], ['gear', 'Unknown program', 'who is it?', 'bad']),
  'git-first-change': map('You change a copy on your own branch. main stays safe until somebody reviews it.', ['branch', 'main', 'wrong address'], ['person', 'Your branch', 'you fix it here'], ['shield', 'Review', 'before it goes back']),
  'disk-full': map('The service has nowhere to write. You find what fills the disk and keep the orders safe.', ['service', 'orders-api', 'cannot write', 'bad'], ['disk', 'Disk', '100% full', 'bad'], ['folder', '/var/lib/orders', 'the only copy, keep it', 'ok']),
  'user-access': map('One person leaves and one arrives. Access follows the job and not the habit.', ['person', 'Leaves', 'must lose every way in', 'bad'], ['server', 'web-01', 'holds the accounts'], ['person', 'Arrives', 'gets only what is needed']),
  'stuck-job': map('An old copy of the job hangs and holds a lock file. The new copy waits for ever.', ['gear', 'Old copy', 'hangs for hours', 'bad'], ['lock', 'Lock file', 'says: do not start'], ['service', 'report-sync', 'refuses to start', 'bad']),
  'proxy-502': map('nginx receives every request and passes it to the shop. 502 means that nginx got no good answer from behind.', ['person', 'Customers', 'see 502'], ['globe', 'nginx, port 80', 'answers 502', 'bad'], ['service', 'shop-api', 'is it running? where?']),
  'ssh-hardening': map('SSH is the front door of a server. Passwords can be guessed. Keys cannot.', ['globe', 'The internet', 'tries passwords all day', 'bad'], ['lock', 'SSH', 'which ways are open?'], ['server', 'web-01', 'your server']),
  'name-resolution': map('A program asks for a name and gets an address. This one gets an old address.', ['service', 'The service', 'asks for a name'], ['globe', 'Name lookup', 'old answer', 'bad'], ['disk', 'Database', 'lives somewhere else now']),
  'systemd-unit': map('A program that was started by hand stops when its owner signs out. A service does not.', ['person', 'Started by hand', 'dies at sign-out', 'bad'], ['file', 'Unit file', 'you write it'], ['service', 'A service', 'always on']),
  'git-undo-release': map('Several changes went out, one after the other. One of them broke payments. You remove only that one.', ['branch', 'Git history', 'which change did it?'], ['service', 'checkout', 'payments fail', 'bad'], ['shield', 'Banner', 'came later, must stay', 'ok']),
  'backup-timer': map('A clock starts the job every night. You also prove that the result is right.', ['clock', '02:00', 'every night'], ['service', 'backup-db', 'runs once and ends'], ['disk', 'The copy', 'must match the data']),
  'restore-backup': map('The live file is damaged. Three backups exist, and you must find out which one to trust.', ['service', 'ledger', 'cannot start', 'bad'], ['disk', 'ledger.db', 'damaged', 'bad'], ['shield', 'Checksums', 'which copy is whole?'], ['folder', 'Backups', 'three nights']),
  'health-script': map('A pipeline asks your script one question: is every server healthy? It understands only a number.', ['gear', 'Pipeline', 'wants to release'], ['file', 'check.sh', 'you write it'], ['server', 'Three servers', 'is one of them sick?']),
  'safe-deploy': map('Your script switches the link, tests the new version, and switches back if the test fails.', ['link', 'current', 'points to one version'], ['shield', 'Health check', '200 or not?'], ['branch', 'Stay or go back', 'the script decides']),
  'leaked-key': map('The key was copied into Git, so every clone has it. Cleaning Git is not enough.', ['key', 'API key', 'known to strangers', 'bad'], ['branch', 'Git history', 'keeps it for ever', 'bad'], ['key', 'A new key', 'makes the old one useless']),
  'night-incident': map('A request passes through every part. Follow it from the left and stop where it breaks.', ['person', 'Customers', 'see errors'], ['globe', 'edge-proxy', 'port 80'], ['service', 'storefront-api', 'is it healthy?'], ['server', 'web-01', 'disk, files, services']),
};

/** The parts of each Azure lab: what they are for, with an everyday comparison. */
export type Piece = { icon: Icon; name: string; use: string; like: string };
export const labPictures: Record<string, { map: Map; pieces: Piece[] }> = {
  'account-safety': {
    map: map('You separate the powerful account from daily work, and let the budget write to you before money is lost.', ['person', 'Daily account', 'limited rights'], ['shield', 'MFA', 'a second proof at sign-in'], ['key', 'Subscription', 'where resources and costs live'], ['mail', 'Budget alert', 'warns you, does not stop spending']),
    pieces: [
      { icon: 'shield', name: 'MFA', use: 'Sign-in needs your password and a second proof, such as your phone. A stolen password alone is not enough.', like: 'A bank card that also needs a PIN.' },
      { icon: 'person', name: 'Microsoft Entra ID', use: 'The list of people and apps that can sign in. Azure asks it who you are.', like: 'The reception desk that checks your badge.' },
      { icon: 'key', name: 'Role assignment', use: 'Says what one person may do, and where. Contributor can build things but cannot hand out access.', like: 'A key that opens two rooms and not the whole building.' },
      { icon: 'folder', name: 'Subscription', use: 'Holds everything you create and collects its cost on one bill.', like: 'One electricity meter for one flat.' },
      { icon: 'mail', name: 'Budget', use: 'Sends an email when spending reaches a limit that you set. It does not switch anything off.', like: 'A fuel light. The car keeps driving.' },
    ],
  },
  'private-storage': {
    map: map('A person signs in, Azure checks the role, and only then can the file be opened. The public door stays shut.', ['person', 'A colleague', 'signs in'], ['key', 'Role', 'may read and write blobs'], ['box', 'Storage account', 'no public access, no shared keys'], ['file', 'contracts', 'the container with the files']),
    pieces: [
      { icon: 'folder', name: 'Resource group', use: 'Keeps the parts of one project together. Delete the group and everything in it goes.', like: 'A project folder that you can throw away in one go.' },
      { icon: 'box', name: 'Storage account', use: 'Stores files in the cloud. It also sets the rules for all of them, such as no public access.', like: 'A storage building with one front gate.' },
      { icon: 'file', name: 'Container and blob', use: 'A blob is one stored file. A container groups blobs.', like: 'Documents in a labelled drawer.' },
      { icon: 'key', name: 'Data role', use: 'Lets a person read or write the files. Being able to manage the account is a separate right.', like: 'The caretaker can repair the building, but cannot read your letters.' },
      { icon: 'clock', name: 'Soft delete', use: 'Keeps a deleted file for some days, so you can bring it back.', like: 'A recycle bin that empties itself after a week.' },
    ],
  },
  'linux-web-server': {
    map: map('A visitor must pass each part from left to right. If the page does not load, check them in this order.', ['globe', 'Visitor', 'opens the page'], ['port', 'Public IP', 'the address on the internet'], ['shield', 'Security group', 'allows web, and SSH only from you'], ['server', 'Linux server', 'nginx answers']),
    pieces: [
      { icon: 'globe', name: 'Virtual network and subnet', use: 'A private network for your servers. A subnet is one part of it.', like: 'A street and one block on that street.' },
      { icon: 'port', name: 'Public IP address', use: 'The address that people on the internet use to reach the server.', like: 'The house number on the front door.' },
      { icon: 'shield', name: 'Network security group', use: 'A list of rules that allow or block traffic. The lowest number is checked first, and the first match decides.', like: 'A doorman who reads a list from the top.' },
      { icon: 'server', name: 'Virtual machine', use: 'A Linux computer that you rent. Its disk and address cost money even while it is stopped, so delete it after the lab.', like: 'A hire car. You pay until you give it back.' },
      { icon: 'file', name: 'cloud-init', use: 'Instructions that the server follows at its first start, such as installing nginx.', like: 'A note for a new colleague on the first day.' },
      { icon: 'box', name: 'Terraform', use: 'Describes all of this in a file, so you can build it again and delete it again in the same way.', like: 'A recipe instead of one cooked meal.' },
    ],
  },
};
