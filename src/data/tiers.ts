/** The one order used everywhere: the level pages, each subject page, the start check and the lab pages. */
export const tierIds = ['beginner', 'intermediate', 'advanced'] as const;
export type TierId = (typeof tierIds)[number];
export type Tier = { id: TierId; name: string; who: string; short: string; ready: string[] };

export const tiers: Tier[] = [
  {
    id: 'beginner',
    name: 'Beginner',
    who: 'Start here if servers and the cloud are new to you. You need no experience.',
    short: 'Read a server, fix a failed service, and build your first safe Azure setup.',
    ready: [
      'Find what a server runs and read its logs',
      'Explain who can read a file with mode 640',
      'Bring a failed service back and make it survive a reboot',
      'Change a file on a Git branch and commit it',
      'Set up an Azure account with MFA and budget alerts',
      'Build a small network and server three ways, then delete it all',
    ],
  },
  {
    id: 'intermediate',
    name: 'Intermediate',
    who: 'For you if you can fix a failed service and have built a small server in the cloud.',
    short: 'Handle the faults of an on-call week, then make systems private, observed and automated.',
    ready: [
      'Free a full disk without losing data',
      'Remove one person’s access and give another person only what they need',
      'Trace a name that points to the wrong address',
      'Follow a 502 error from the web server to the program behind it',
      'Undo one bad change in Git and keep the rest',
      'Turn a program into a service that starts by itself',
      'Ship infrastructure through a pipeline, once those Azure labs are ready',
    ],
  },
  {
    id: 'advanced',
    name: 'Advanced',
    who: 'For you if you can run one system well and want to own several, including at night.',
    short: 'Automate with proof, lead an incident, run Kubernetes and finish a capstone.',
    ready: [
      'Schedule a backup and prove that the copy matches the data',
      'Restore from the right backup, not just the newest one',
      'Replace a leaked key and write a release that undoes itself',
      'Write a check that a pipeline can trust',
      'Work through several faults at once and report what happened',
      'Run and repair Kubernetes, once those Azure labs are ready',
      'Explain the design, cost and recovery of your capstone',
    ],
  },
];
export const tierName = (id: TierId) => tiers.find((t) => t.id === id)!.name;
