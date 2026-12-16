/** The Linux course: modules in the order to take them. The order here is the order everywhere on the site. */
import type { TierId } from './tiers';

export type Module = { id: string; tier: TierId; title: string; about: string; missions: string[] };
export const modules: Module[] = [
  { id: 'first-steps', tier: 'beginner', title: 'First steps with the command line', about: 'Start here if you have never typed a command. You learn to move, read, search and tidy up.', missions: ['move-around', 'make-files', 'read-files', 'search-text', 'chain-commands', 'tidy-files'] },
  { id: 'who-may', tier: 'beginner', title: 'Who may do what', about: 'Accounts, the administrator, and the rules on each file.', missions: ['use-sudo', 'number-permissions', 'permissions'] },
  { id: 'programs', tier: 'beginner', title: 'Programs, services and websites', about: 'What runs on a server, how to start it, and how to see that it works.', missions: ['look-at-programs', 'start-stop', 'ask-website', 'broken-service', 'port-conflict'] },
  { id: 'investigate', tier: 'beginner', title: 'Find the answer yourself', about: 'You combine what you know to explore a server, read logs and compare settings.', missions: ['first-login', 'read-logs', 'compare-configs'] },
  { id: 'git', tier: 'beginner', title: 'Work with Git', about: 'Read the history of a project, then make your first safe change.', missions: ['git-look', 'git-first-change'] },
  { id: 'scripts', tier: 'intermediate', title: 'Write small scripts', about: 'Let the computer do the boring part. You need this for everything that follows.', missions: ['first-script', 'repeat-work'] },
  { id: 'on-call', tier: 'intermediate', title: 'Faults of an on-call week', about: 'A full disk, a stuck job, a 502 error and a wrong address.', missions: ['disk-full', 'stuck-job', 'proxy-502', 'name-resolution'] },
  { id: 'access', tier: 'intermediate', title: 'People and secure access', about: 'Give the right access, take it away in time, and close the weak ways in.', missions: ['user-access', 'ssh-hardening'] },
  { id: 'run', tier: 'intermediate', title: 'Run it and change it safely', about: 'Turn a program into a service, and undo one bad change.', missions: ['systemd-unit', 'git-undo-release'] },
  { id: 'recovery', tier: 'advanced', title: 'Backups you can trust', about: 'Make a backup every night, then prove that you can use it.', missions: ['backup-timer', 'restore-backup'] },
  { id: 'automate', tier: 'advanced', title: 'Automate releases', about: 'Write the checks and the way back that a pipeline needs.', missions: ['health-script', 'safe-deploy'] },
  { id: 'incidents', tier: 'advanced', title: 'Lead an incident', about: 'A leaked key, then three faults in one night.', missions: ['leaked-key', 'night-incident'] },
];
export const moduleOf = (mission: string) => modules.find((m) => m.missions.includes(mission))!;
