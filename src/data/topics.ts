/**
 * The learning path: three levels, each with stages, each with short topics.
 * The order follows Microsoft Learn: cloud ideas first, then core services, then running them.
 * Every service name and link was checked against the official page. `npm test` checks the structure.
 */
import type { Icon, Map } from './pictures';
import type { TierId } from './tiers';

/** core: learn it now. extra: know what it means, and go deeper when a job needs it. */
export type Need = 'core' | 'extra';
export type Service = { name: string; url: string };
export type Topic = {
  id: string;
  name: string;
  need: Need;
  what: string;
  work: string;
  map: Map;
  ask: string;
  answer: string;
  azure: Service;
  aws: Service;
  /** Ready work as "linux/id" or "azure/id", or the title of a planned Azure lab. */
  practice: string[];
};
export type Stage = { id: string; tier: TierId; title: string; goal: string; topics: Topic[] };

type N = [icon: Icon, name: string, note: string, state?: 'bad' | 'ok'];
type S = [name: string, path: string];
const url = (base: string, p: string) => (p.startsWith('https://') ? p : base + p);
const t = (id: string, name: string, need: Need, what: string, work: string, caption: string, nodes: N[], ask: string, answer: string, azure: S, aws: S, ...practice: string[]): Topic => ({
  id, name, need, what, work, ask, answer, practice,
  map: { caption, nodes: nodes.map(([icon, n, note, state]) => ({ icon, name: n, note, state })) },
  azure: { name: azure[0], url: url('https://learn.microsoft.com/en-us/', azure[1]) },
  aws: { name: aws[0], url: url('https://docs.aws.amazon.com/', aws[1]) },
});

export const stages: Stage[] = [
  // ---------------------------------------------------------------- beginner
  {
    id: 'basics', tier: 'beginner', title: 'Everyday tools', goal: 'The skills you use every day, whichever cloud you choose.',
    topics: [
      t('linux', 'Linux', 'core', 'Linux is the system that runs on most cloud servers. You control it by typing commands instead of clicking.', 'A website is down at night. You sign in to its Linux server, read the log and start the service again.', 'You type a command, the server does the work, and the log tells you what happened.',
        [['person', 'You', 'type a command'], ['server', 'Linux server', 'does the work'], ['file', 'Log', 'tells you what happened']], 'Why do most cloud engineers learn Linux first?', 'Because most of the servers and containers they look after run Linux, and a server in the cloud usually has no desktop to click on.',
        ['Virtual machines in Azure', 'azure/virtual-machines/overview'], ['Amazon Linux', 'linux/al2023/ug/what-is-amazon-linux.html'], 'linux/move-around', 'linux/make-files', 'linux/read-files', 'linux/tidy-files', 'linux/use-sudo', 'linux/number-permissions', 'linux/look-at-programs', 'linux/start-stop', 'linux/first-login', 'linux/permissions', 'linux/broken-service', 'linux/stuck-job'),
      t('bash', 'Bash scripts', 'core', 'A script is a file with commands that run one after the other. Bash is the program that reads them.', 'You check ten servers every morning. A script does it in seconds and never forgets one.', 'Write the steps once. Run them as often as you like.',
        [['file', 'check.sh', 'your steps'], ['gear', 'Bash', 'runs them in order'], ['server', 'Ten servers', 'all checked', 'ok']], 'How does a script tell another program that it failed?', 'With its exit code. 0 means success and every other number means failure.',
        ['Azure CLI with Bash', 'cli/azure/use-azure-cli-successfully-bash'], ['AWS CLI', 'cli/latest/userguide/cli-chap-welcome.html'], 'linux/search-text', 'linux/chain-commands', 'linux/first-script', 'linux/repeat-work', 'linux/health-script'),
      t('git', 'Git', 'core', 'Git keeps the history of your files. You can see who changed what, work on a copy, and undo a mistake.', 'A change breaks payments. You find it in the history and undo only that one.', 'You work on a branch, somebody reviews it, and then it joins the main version.',
        [['branch', 'Your branch', 'a safe copy'], ['person', 'Review', 'a colleague checks'], ['shield', 'main', 'the version that runs', 'ok']], 'Why do teams not change the main version directly?', 'A branch lets somebody check the change first, and keeps the running version safe until it is approved.',
        ['Introduction to Git', 'training/modules/intro-to-git/'], ['DevOps on AWS', 'https://aws.amazon.com/devops/'], 'linux/git-look', 'linux/git-first-change', 'linux/git-undo-release', 'Ship and revert a reviewed change with Git'),
      t('networking-basics', 'Networking basics', 'core', 'An IP address says which machine you want. A port says which program on it. DNS turns a name such as example.com into an address.', 'A page does not load. You check in order: does the name give an address, is the port open, does the program answer?', 'A name becomes an address, and the port leads to the right program.',
        [['globe', 'example.com', 'a name'], ['mail', 'DNS', 'gives the address'], ['port', 'Port 443', 'the door for HTTPS'], ['service', 'Web server', 'answers']], 'The name works but the connection is refused. What does that tell you?', 'DNS is fine. Nothing is listening on that port, or something on the way rejects the connection.',
        ['Network fundamentals', 'training/modules/network-fundamentals/'], ['What is computer networking?', 'https://aws.amazon.com/what-is/computer-networking/'], 'linux/ask-website', 'linux/port-conflict', 'linux/proxy-502', 'linux/name-resolution'),
      t('python', 'Python', 'core', 'Python is a programming language that is easy to read. Cloud engineers use it when a Bash script gets too long.', 'Finance wants a weekly list of servers without an owner. A short Python script asks the cloud and makes the list.', 'Your script asks the cloud a question and turns the answer into a report.',
        [['file', 'report.py', 'your script'], ['globe', 'Cloud API', 'answers with data'], ['mail', 'Report', 'goes to the team', 'ok']], 'When would you pick Python over Bash?', 'When you work with structured data, call an API many times, or need tests and good error handling.',
        ['Azure SDK for Python', 'azure/developer/python/sdk/azure-sdk-overview'], ['Boto3, the AWS SDK for Python', 'https://docs.aws.amazon.com/boto3/latest/'], 'Turn a manual report into a Python script'),
      t('security-basics', 'Security basics', 'core', 'Give each person only the access they need, ask for a second proof at sign-in, and never write passwords in code.', 'A password leaks. Because sign-in also needs a phone, the attacker still cannot get in.', 'One stolen password should never be enough.',
        [['key', 'Password', 'can be stolen', 'bad'], ['shield', 'Second proof', 'your phone', 'ok'], ['lock', 'Account', 'stays closed']], 'What does "least privilege" mean?', 'A person or program gets only the access that its work needs, and nothing more.',
        ['Describe identity, access and security', 'training/modules/describe-azure-identity-access-security/'], ['Security best practices in IAM', 'IAM/latest/UserGuide/best-practices.html'], 'azure/account-safety', 'linux/ssh-hardening', 'linux/user-access'),
    ],
  },
  {
    id: 'cloud-ideas', tier: 'beginner', title: 'How the cloud works', goal: 'The words you hear in every meeting and interview.',
    topics: [
      t('what-is-cloud', 'What is the cloud?', 'core', 'Cloud means that you rent computers, storage and networks over the internet. You pay for what you use and do not buy the machines.', 'A shop needs ten servers for a sale and two on a normal day. In the cloud it rents eight more for a few days.', 'You ask for a server, and the provider runs the building and the machine.',
        [['person', 'You', 'ask for a server'], ['globe', 'Cloud provider', 'owns the machines'], ['server', 'Your server', 'ready in minutes', 'ok']], 'What is the main cost difference from buying servers?', 'You pay for use as you go, instead of paying a large amount before you start.',
        ['Describe cloud computing', 'training/modules/describe-cloud-compute/'], ['What is cloud computing?', 'https://aws.amazon.com/what-is-cloud-computing/'], 'azure/account-safety'),
      t('regions', 'Regions and zones', 'core', 'A region is a place in the world with data centres. Many regions have zones: separate buildings with their own power and network.', 'One building loses power. Your site stays online, because a second copy runs in another zone.', 'Two zones in one region protect you when one building fails.',
        [['globe', 'Region', 'a place in the world'], ['server', 'Zone 1', 'loses power', 'bad'], ['server', 'Zone 2', 'keeps running', 'ok']], 'Which two things do you think about when you pick a region?', 'How close it is to your users, and the rules about where the data may be stored. Price and available services matter too.',
        ['Azure regions and availability zones', 'azure/reliability/availability-zones-overview'], ['AWS Regions and Availability Zones', 'global-infrastructure/latest/regions/aws-regions-availability-zones.html'], 'Remove a single point of failure'),
      t('service-models', 'IaaS, PaaS and SaaS', 'core', 'They say how much the provider does for you. IaaS: you rent a server. PaaS: you bring only your app. SaaS: you only use the finished product.', 'Your team spends days on server updates. Moving the app to a PaaS gives that work to the provider.', 'The further right, the less you look after yourself.',
        [['server', 'IaaS', 'you run the server'], ['box', 'PaaS', 'you bring the app'], ['person', 'SaaS', 'you just use it']], 'Is a virtual machine IaaS, PaaS or SaaS?', 'IaaS. You look after the operating system and everything on it.',
        ['Describe cloud service types', 'training/modules/describe-cloud-service-types/'], ['Types of cloud computing', 'https://aws.amazon.com/types-of-cloud-computing/'], 'azure/linux-web-server'),
      t('deployment-models', 'Public, private and hybrid', 'core', 'Public cloud: many customers share one provider. Private cloud: one company uses it alone. Hybrid: both, connected. Multi-cloud: more than one provider.', 'A bank keeps old systems in its own building and runs its new app in Azure. That is hybrid.', 'Hybrid connects your own building with a public cloud.',
        [['server', 'Own building', 'older systems'], ['link', 'Secure connection', 'joins both'], ['globe', 'Public cloud', 'new systems']], 'What is the difference between hybrid and multi-cloud?', 'Hybrid joins your own servers with a cloud. Multi-cloud uses two or more cloud providers.',
        ['Describe cloud computing', 'training/modules/describe-cloud-compute/'], ['What is hybrid cloud?', 'https://aws.amazon.com/what-is/hybrid-cloud/']),
      t('shared-responsibility', 'Who is responsible?', 'core', 'The provider protects the buildings and machines. You protect your data, your accounts and your settings. This is called shared responsibility.', 'Private files appear on the internet because somebody opened them to everyone. The provider did nothing wrong. The setting was yours.', 'The provider looks after the cloud. You look after what you put in it.',
        [['server', 'Provider', 'buildings and machines'], ['key', 'You', 'accounts and settings'], ['file', 'You', 'your data']], 'Who installs updates for Linux on your virtual machine?', 'You do. The provider looks after the physical machine below it.',
        ['Shared responsibility in the cloud', 'azure/security/fundamentals/shared-responsibility'], ['Shared Responsibility Model', 'https://aws.amazon.com/compliance/shared-responsibility-model/'], 'azure/account-safety'),
      t('cloud-words', 'Speed, size and promises', 'core', 'Latency is how long one answer takes. Throughput is how much work gets done at once. Scaling adds capacity. An SLA is the uptime that the provider promises.', 'Users say the app is slow. You ask: is each answer slow, or are there too many users at once? The repair is different.', 'Measure first. Slow answers and too many users need different repairs.',
        [['clock', 'Latency', 'time for one answer'], ['service', 'Throughput', 'answers per second'], ['shield', 'SLA', 'promised uptime']], 'What usually happens when a provider misses its SLA?', 'You can ask for a credit on your bill. It does not bring back the time you were offline, so you still design for failure.',
        ['Describe the benefits of cloud services', 'training/modules/describe-benefits-use-cloud-services/'], ['Reliability on AWS', 'wellarchitected/latest/framework/reliability.html']),
    ],
  },
  {
    id: 'building-blocks', tier: 'beginner', title: 'First building blocks', goal: 'The parts that almost every system is made of.',
    topics: [
      t('virtual-machines', 'Virtual machines', 'core', 'A virtual machine is a computer made of software. Many of them share one physical machine, and each one acts like its own computer.', 'An old program needs a full server. You create a virtual machine, install the program, and delete it when nobody needs it.', 'One physical machine is split into several virtual ones.',
        [['server', 'Physical machine', 'owned by the provider'], ['gear', 'Hypervisor', 'splits it'], ['box', 'Your machine', 'one part, only yours', 'ok']], 'You pick a size for a virtual machine. What are you choosing?', 'Mostly how many processors and how much memory it has. The price follows the size.',
        ['Azure Virtual Machines', 'azure/virtual-machines/overview'], ['Amazon EC2', 'AWSEC2/latest/UserGuide/concepts.html'], 'azure/linux-web-server'),
      t('storage-types', 'Three kinds of storage', 'core', 'Object storage keeps whole files such as photos. Block storage is a disk for one server. File storage is a shared folder for many servers.', 'A colleague stores thousands of photos on a server disk and it fills up. Object storage is cheaper and does not fill up like a disk.', 'Choose by who needs the data and how.',
        [['box', 'Object', 'photos, backups'], ['disk', 'Block', 'a disk for a server'], ['folder', 'File', 'a shared folder']], 'Where would you keep a million customer photos?', 'In object storage. Programs read and write whole files there over the network, and you pay for what you store.',
        ['Introduction to Azure Storage', 'azure/storage/common/storage-introduction'], ['Amazon S3, for objects', 'AmazonS3/latest/userguide/Welcome.html'], 'azure/private-storage', 'linux/disk-full'),
      t('virtual-networks', 'Virtual networks', 'core', 'A virtual network is your own private network in the cloud. Subnets divide it into parts, for example one for websites and one for databases.', 'The website must reach the database, but the internet must not. You put them in different subnets and set rules.', 'Subnets keep public and private parts away from each other.',
        [['globe', 'Internet', 'visitors'], ['service', 'Web subnet', 'may be reached'], ['disk', 'Data subnet', 'private', 'ok']], 'Why do we use more than one subnet?', 'So each part can have its own rules. A database can stay private while a website accepts visitors.',
        ['Azure Virtual Network', 'azure/virtual-network/virtual-networks-overview'], ['Amazon VPC', 'vpc/latest/userguide/what-is-amazon-vpc.html'], 'azure/linux-web-server'),
      t('firewall-rules', 'Firewall rules', 'core', 'Firewall rules say which traffic may come in or go out. In the cloud you attach them to a server or to a subnet.', 'A new website is online but nobody can open it. The rule for web traffic is missing.', 'Only the traffic that a rule allows gets through.',
        [['globe', 'Visitor', 'wants the page'], ['shield', 'Rule', 'allow port 443', 'ok'], ['server', 'Web server', 'answers']], 'Should the port for SSH be open to the whole internet?', 'No. Allow only the addresses that need it, or use a service that needs no open port.',
        ['Network security groups', 'azure/virtual-network/network-security-groups-overview'], ['Security groups', 'vpc/latest/userguide/vpc-security-groups.html'], 'azure/linux-web-server', 'linux/ssh-hardening'),
      t('roles', 'Users, groups and roles', 'core', 'A role is a list of allowed actions. You give it to a person or a group, for one part of your cloud.', 'A student joins for three months. You add them to a group that can look but not delete.', 'Person, role and place together decide what is allowed.',
        [['person', 'Who', 'a person or group'], ['key', 'Role', 'what they may do'], ['folder', 'Where', 'one part of the cloud']], 'Why give a role to a group and not to each person?', 'When somebody joins or leaves, you change the group once and all access follows.',
        ['Azure role-based access control', 'azure/role-based-access-control/overview'], ['AWS IAM', 'IAM/latest/UserGuide/introduction.html'], 'azure/account-safety', 'linux/user-access'),
      t('cost-basics', 'Prices and budgets', 'core', 'Most services charge for time, size or use. A budget sends a warning when you reach a limit. It does not stop the spending.', 'Somebody forgets a test server over the holidays. The budget email arrives before the bill gets large.', 'A budget warns you. You still have to act.',
        [['server', 'Forgotten server', 'costs money every hour', 'bad'], ['mail', 'Budget alert', 'warns you'], ['person', 'You', 'delete the server', 'ok']], 'Does a budget alert switch your servers off?', 'No. It only tells you. Delete what you do not need.',
        ['Create and manage budgets', 'azure/cost-management-billing/costs/tutorial-acm-create-budgets'], ['AWS Budgets', 'cost-management/latest/userguide/budgets-managing-costs.html'], 'azure/account-safety'),
    ],
  },
  // ------------------------------------------------------------ intermediate
  {
    id: 'networks', tier: 'intermediate', title: 'Networks', goal: 'Guide traffic to the right place and keep private things private.',
    topics: [
      t('nat', 'Private servers and NAT', 'core', 'A private server has no address on the internet. NAT lets it go out, for example for updates, but nobody outside can start a connection to it.', 'An auditor asks why a database server has a public address. You remove it and send updates through NAT.', 'NAT is a one-way door.',
        [['server', 'Private server', 'no public address'], ['shield', 'NAT', 'only lets traffic out'], ['globe', 'Internet', 'updates']], 'Can a visitor open a connection to a server through a NAT gateway?', 'No. Only connections that start on the private side get through, and their answers.',
        ['Azure NAT Gateway', 'azure/nat-gateway/nat-overview'], ['NAT gateways', 'vpc/latest/userguide/vpc-nat-gateway.html'], 'Reach a server that has no public address'),
      t('cloud-dns', 'DNS in the cloud', 'core', 'A cloud DNS service holds the names of your systems. A private zone holds names that only your own network can see.', 'You move a site to a new server. You change one DNS record and visitors follow.', 'Change the record, and the same name leads to a new place.',
        [['person', 'Visitor', 'types the same name'], ['globe', 'DNS record', 'you change it'], ['server', 'New server', 'gets the visit', 'ok']], 'You changed a DNS record but some users still see the old site. Why?', 'DNS answers are kept for a time, called the TTL. Those users still have the old answer.',
        ['Azure DNS', 'azure/dns/dns-overview'], ['Amazon Route 53', 'Route53/latest/DeveloperGuide/Welcome.html'], 'linux/name-resolution', 'Make private names resolve'),
      t('load-balancers', 'Load balancers', 'core', 'A load balancer receives all requests and shares them between several servers. It stops sending work to a server that does not answer.', 'One of three servers crashes at noon. Customers notice nothing, because the other two get its work.', 'The load balancer skips the server that fails its health check.',
        [['person', 'Customers', 'one address'], ['branch', 'Load balancer', 'shares the work'], ['server', 'Server A', 'healthy', 'ok'], ['server', 'Server B', 'skipped', 'bad']], 'How does a load balancer know that a server is broken?', 'It sends a health check every few seconds. A server that fails several in a row gets no more requests.',
        ['Azure Load Balancer', 'azure/load-balancer/load-balancer-overview'], ['Elastic Load Balancing', 'elasticloadbalancing/latest/userguide/what-is-load-balancing.html'], 'linux/proxy-502', 'Remove a single point of failure'),
      t('vpn', 'VPN and private lines', 'core', 'A VPN is a protected tunnel over the internet between an office and the cloud. A private line does not use the public internet at all.', 'A factory must send data to Azure. A VPN is ready quickly. When the data grows, the company orders a private line.', 'The tunnel protects the traffic on its way.',
        [['server', 'Office', 'your building'], ['lock', 'VPN tunnel', 'encrypted'], ['globe', 'Cloud network', 'private']], 'Why would a company pay more for a private line?', 'For steady speed and because the traffic does not cross the public internet.',
        ['Azure VPN Gateway', 'azure/vpn-gateway/vpn-gateway-about-vpngateways'], ['AWS Site-to-Site VPN', 'vpn/latest/s2svpn/VPC_VPN.html'], 'Connect an office to the cloud with a VPN'),
      t('cdn', 'CDN and caching', 'core', 'A CDN keeps copies of your files in many cities. Visitors get the copy that is close to them.', 'Your server is in Singapore and users in Manila and Paris wait for images. A CDN serves both from nearby.', 'The first visitor fills the copy. Later visitors get it fast.',
        [['person', 'Visitor', 'anywhere'], ['globe', 'Nearby copy', 'fast answer', 'ok'], ['server', 'Your server', 'less work']], 'You replaced an image but visitors still see the old one. Why?', 'The CDN still has the old copy. Clear it, or give the new file a new name.',
        ['Azure Front Door', 'azure/frontdoor/front-door-overview'], ['Amazon CloudFront', 'AmazonCloudFront/latest/DeveloperGuide/Introduction.html'], 'Speed up a site with a CDN'),
    ],
  },
  {
    id: 'data', tier: 'intermediate', title: 'Data', goal: 'Store data in the right place, and get it back when something breaks.',
    topics: [
      t('relational', 'SQL databases', 'core', 'A relational database keeps data in tables with fixed columns. With a managed one, the provider does the updates and the backups.', 'Your team runs a database on its own server and forgets updates. You move it to a managed service.', 'The app stays the same. The provider looks after the database server.',
        [['service', 'Your app', 'asks with SQL'], ['disk', 'Managed database', 'tables'], ['clock', 'Backups', 'automatic', 'ok']], 'What do you still look after in a managed database?', 'Your tables and queries, who has access, and whether a restore really works.',
        ['Azure Database for PostgreSQL', 'azure/postgresql/overview'], ['Amazon RDS', 'AmazonRDS/latest/UserGuide/Welcome.html'], 'Move data off the server to PostgreSQL'),
      t('nosql', 'NoSQL databases', 'core', 'A NoSQL database does not need fixed tables. It keeps items under a key and stays fast with very many users.', 'A game saves the score of every player each second. Items with a key fit better than tables with many links.', 'You ask with a key and get one item back.',
        [['service', 'Your app', 'asks for player 42'], ['key', 'Key', 'finds it directly'], ['file', 'Item', 'name, score, level']], 'When is a SQL database the better choice?', 'When the data has many links, and you need reports or changes across several tables at once.',
        ['Azure Cosmos DB', 'azure/cosmos-db/overview'], ['Amazon DynamoDB', 'amazondynamodb/latest/developerguide/Introduction.html'], 'Store fast-changing data in a NoSQL database'),
      t('storage-tiers', 'Cheaper storage for old data', 'core', 'Files that you rarely open can move to a cheaper class. Storing costs less there, but reading costs more and can take longer.', 'A company must keep invoices for years and almost never opens them. A rule moves them to the archive class.', 'A rule moves files as they get older.',
        [['file', 'New file', 'fast class'], ['clock', 'After some months', 'a rule moves it'], ['box', 'Archive', 'cheap, slow to read']], 'Why should you not archive files that you read every day?', 'Reading from an archive costs extra and can take hours.',
        ['Access tiers for blob data', 'azure/storage/blobs/access-tiers-overview'], ['S3 storage classes', 'AmazonS3/latest/userguide/storage-class-intro.html'], 'azure/private-storage'),
      t('backups', 'Backup and restore', 'core', 'A backup is a copy from an earlier time. It is only worth something after you have restored it once as a test.', 'Somebody deletes the wrong table. You restore last night’s copy and tell the team how much was lost.', 'Two numbers matter: how much data you lose, and how long you are offline.',
        [['disk', 'Live data', 'damaged', 'bad'], ['clock', 'Last good backup', 'from last night'], ['shield', 'Restored', 'and checked', 'ok']], 'What do RPO and RTO mean?', 'RPO is how much data you can afford to lose, as time. RTO is how long you can afford to be offline.',
        ['Azure Backup', 'azure/backup/backup-overview'], ['AWS Backup', 'aws-backup/latest/devguide/whatisbackup.html'], 'linux/backup-timer', 'linux/restore-backup', 'Restore a server and time it'),
    ],
  },
  {
    id: 'operations', tier: 'intermediate', title: 'Keep it running', goal: 'Notice problems early and stay online when a part fails.',
    topics: [
      t('monitoring', 'Monitoring and logs', 'core', 'Metrics are numbers over time, such as errors per minute. Logs are the details of each event. Alerts wake you up when a number is wrong.', 'Errors rise after a release. An alert arrives in two minutes, and the log shows the reason.', 'The metric says that something is wrong. The log says why.',
        [['service', 'Your app', 'sends data'], ['clock', 'Metrics and logs', 'collected'], ['mail', 'Alert', 'reaches you', 'ok']], 'What makes a good alert?', 'It tells you that users have a problem and that a person must act now. Everything else belongs in a report.',
        ['Azure Monitor', 'azure/azure-monitor/fundamentals/overview'], ['Amazon CloudWatch', 'AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html'], 'linux/read-logs', 'Notice a fault before users do'),
      t('availability', 'High availability', 'core', 'High availability means that one broken part does not stop the whole system. You run at least two of everything important.', 'One server needs an update. You update it while the other one serves the customers.', 'Look for the part that exists only once.',
        [['branch', 'Load balancer', 'two zones'], ['server', 'Two servers', 'one may fail', 'ok'], ['disk', 'One database', 'the weak point', 'bad']], 'What is a single point of failure?', 'A part that exists only once. When it stops, everything stops.',
        ['What is reliability in Azure?', 'azure/reliability/overview'], ['Reliability on AWS', 'wellarchitected/latest/framework/reliability.html'], 'Remove a single point of failure'),
      t('autoscaling', 'Automatic scaling', 'core', 'Automatic scaling adds servers when there is much work and removes them when it is quiet.', 'Ticket sales open at 10:00. The system grows before the rush and shrinks afterwards, so you do not pay all day.', 'More work, more servers. Less work, lower bill.',
        [['person', 'Many visitors', 'at 10:00'], ['gear', 'Scaling rule', 'processor above 70%'], ['server', 'More servers', 'added for you', 'ok']], 'Why do you also need a rule that removes servers?', 'Without it you keep paying for servers that nobody uses.',
        ['Azure Virtual Machine Scale Sets', 'azure/virtual-machine-scale-sets/overview'], ['Amazon EC2 Auto Scaling', 'autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html'], 'Survive a traffic spike'),
      t('spot', 'Spot and reserved prices', 'extra', 'Reserved: you promise to use capacity for one or three years and pay less. Spot: you use spare capacity at a low price, but the provider can take it back.', 'A nightly job can stop and start again, so it runs on spot. The main database runs all year, so it is reserved.', 'Pick the price by how the work behaves.',
        [['clock', 'Runs all year', 'reserve it'], ['service', 'Changes a lot', 'pay as you go'], ['gear', 'May be stopped', 'use spot']], 'Why should a payment system not run only on spot machines?', 'The provider can take them back at short notice.',
        ['Azure Spot Virtual Machines', 'azure/virtual-machines/spot-vms'], ['Spot Instances', 'AWSEC2/latest/UserGuide/using-spot-instances.html'], 'Cut the bill without hurting the service'),
    ],
  },
  {
    id: 'safe-access', tier: 'intermediate', title: 'Safe access', goal: 'Protect apps and data without slowing the team down.',
    topics: [
      t('app-identity', 'Sign-in for apps', 'core', 'An app can have its own identity, like a person. The cloud gives it short-lived access, so there is no password to store or leak.', 'A key sits in a settings file and somebody copies it to a chat. With an app identity there is no key to copy.', 'The app proves who it is and gets access for a short time.',
        [['service', 'Your app', 'has an identity'], ['shield', 'Cloud sign-in', 'checks it'], ['box', 'Storage', 'opens for a short time', 'ok']], 'Why is this safer than a key in a file?', 'There is no long-lived secret that somebody can copy or forget to change.',
        ['Managed identities', 'entra/identity/managed-identities-azure-resources/overview'], ['IAM roles', 'IAM/latest/UserGuide/id_roles.html'], 'Let an app sign in without a password'),
      t('secrets', 'Keys and passwords', 'core', 'Some secrets cannot be avoided. A secret store keeps them in one safe place, records who reads them, and helps you change them.', 'A key was saved in Git. Deleting the file is not enough, because it stays in the history. You create a new key and block the old one.', 'The secret lives in the store and never in the code.',
        [['branch', 'Code', 'no secrets inside', 'ok'], ['key', 'Secret store', 'keeps and logs'], ['service', 'App', 'reads when it starts']], 'A key was public for five minutes. What do you do first?', 'Replace it and turn the old one off. Then find out who used it.',
        ['Azure Key Vault', 'azure/key-vault/general/overview'], ['AWS Secrets Manager', 'secretsmanager/latest/userguide/intro.html'], 'linux/leaked-key', 'linux/permissions', 'Rotate a leaked secret'),
      t('encryption', 'Encryption', 'core', 'Encryption makes data unreadable without a key. You need it in two places: while data travels, and while it is stored.', 'A customer asks how you protect their data. You show HTTPS for the way and encrypted disks for the storage.', 'Protected on the way and protected when stored.',
        [['person', 'Browser', 'sends data'], ['lock', 'HTTPS', 'on the way', 'ok'], ['disk', 'Encrypted storage', 'when stored', 'ok']], 'Does encryption help when an attacker has a valid account?', 'Not much. The system decrypts the data for that account. You also need good access rules.',
        ['Azure encryption overview', 'azure/security/fundamentals/encryption-overview'], ['AWS Key Management Service', 'kms/latest/developerguide/overview.html'], 'azure/private-storage'),
      t('zero-trust', 'Zero Trust', 'core', 'Zero Trust means that nobody is trusted only because they are inside the network. Every request is checked.', 'A laptop in the office has a virus. It still cannot open the database, because each system asks for proof.', 'Being inside is not enough. Every door checks again.',
        [['person', 'Colleague', 'inside the office'], ['shield', 'Check', 'who, which device'], ['disk', 'Database', 'opens only with proof', 'ok']], 'What are the three ideas of Zero Trust?', 'Check every request, give the least access, and plan as if an attacker is already inside.',
        ['Zero Trust guidance', 'security/zero-trust/zero-trust-overview'], ['Zero Trust on AWS', 'https://aws.amazon.com/security/zero-trust/'], 'Cut an over-powered role down to size'),
    ],
  },
  {
    id: 'automation', tier: 'intermediate', title: 'Build and release', goal: 'Let code build your systems, so that every release is the same.',
    topics: [
      t('terraform', 'Infrastructure as code', 'core', 'You describe servers and networks in a file. A tool such as Terraform reads it and builds exactly that.', 'A colleague built the test system by hand and is on holiday. With a file, anyone can build it again.', 'Read the plan before you say yes.',
        [['file', 'main.tf', 'what you want'], ['gear', 'Plan', 'shows the changes'], ['globe', 'Cloud', 'builds it', 'ok']], 'Why do you read the plan before you apply it?', 'It shows what will be created, changed or deleted. A small edit can delete a database.',
        ['Terraform on Azure', 'azure/developer/terraform/overview'], ['AWS CloudFormation', 'AWSCloudFormation/latest/UserGuide/Welcome.html'], 'azure/linux-web-server', 'Turn copied Terraform into a module', 'Share Terraform state and repair drift'),
      t('configuration', 'Server setup tools', 'core', 'These tools give many servers the same settings and correct a server that has changed. Ansible is a well-known one.', 'Fifty servers need a new security setting. You write it once and the tool applies it to all of them.', 'One description, the same result on every server.',
        [['file', 'Description', 'the settings you want'], ['gear', 'Tool', 'applies them'], ['server', 'Fifty servers', 'all the same', 'ok']], 'How does this differ from Terraform?', 'Terraform creates the servers and networks. These tools set up what is inside a server.',
        ['Ansible on Azure', 'azure/developer/ansible/overview'], ['AWS Systems Manager', 'systems-manager/latest/userguide/what-is-systems-manager.html'], 'linux/compare-configs', 'linux/systemd-unit', 'azure/linux-web-server'),
      t('cicd', 'CI/CD pipelines', 'core', 'A pipeline tests each change and then releases it. CI is the testing part and CD is the release part.', 'A developer sends a change at 16:00. The pipeline finds a mistake in three minutes, before any customer does.', 'Every change takes the same way, and a failed test stops it.',
        [['branch', 'Change', 'sent to Git'], ['shield', 'Tests', 'stop mistakes'], ['globe', 'Release', 'the same each time', 'ok']], 'What should happen when a test fails?', 'The pipeline stops and the change is not released.',
        ['GitHub Actions for Azure', 'azure/developer/github/github-actions'], ['AWS CodePipeline', 'codepipeline/latest/userguide/welcome.html'], 'linux/health-script', 'Stop a broken change before it merges', 'Deploy without a stored cloud secret'),
      t('containers', 'Containers and Docker', 'core', 'A container holds your app and everything it needs. It starts in seconds and runs the same on every computer. Docker is the best-known tool.', '"It works on my laptop" but not on the server. In a container, both run exactly the same package.', 'Build once, run anywhere.',
        [['file', 'Your app', 'and its parts'], ['box', 'Image', 'the package'], ['server', 'Any server', 'runs it', 'ok']], 'What is the difference between a container and a virtual machine?', 'A virtual machine has its own operating system. Containers share the one on the server, so they are smaller and start faster.',
        ['Azure Container Instances', 'azure/container-instances/container-instances-overview'], ['Containers on AWS', 'https://builder.aws.com/learn/topics/containers'], 'Package an app and publish the image'),
      t('registries', 'Image registries', 'core', 'A registry stores finished container images, each with a version. Servers fetch the version that they should run.', 'The new version is broken. The old image is still in the registry, so you go back in a minute.', 'The pipeline puts images in, and servers take them out.',
        [['gear', 'Pipeline', 'builds an image'], ['folder', 'Registry', 'keeps versions'], ['server', 'Server', 'fetches one']], 'Why is the tag "latest" risky in production?', 'It can point to another image tomorrow, so you do not know what runs. Use a fixed version.',
        ['Azure Container Registry', 'azure/container-registry/container-registry-intro'], ['Amazon ECR', 'AmazonECR/latest/userguide/what-is-ecr.html'], 'Package an app and publish the image'),
      t('release-ways', 'Safe ways to release', 'core', 'Rolling: replace servers one by one. Blue-green: run old and new side by side and switch. Canary: give the new version to a few users first.', 'You send 10% of visitors to the new version. Errors rise, so you switch back, and 90% never noticed.', 'A canary shows a problem while it is still small.',
        [['person', 'All visitors', '100%'], ['service', 'Old version', '90%', 'ok'], ['service', 'New version', '10%, watched']], 'Which way gives the fastest return to the old version?', 'Blue-green. The old version is still running, so you only switch back.',
        ['Azure Container Apps revisions', 'azure/container-apps/revisions'], ['AWS CodeDeploy', 'codedeploy/latest/userguide/welcome.html'], 'linux/safe-deploy', 'Run a container without managing servers'),
      t('serverless', 'Serverless functions', 'core', 'You give the cloud a small piece of code. It runs when something happens, and you do not look after a server.', 'A customer uploads a photo. A function makes a small copy of it and stops. You pay for that moment.', 'Something happens, the code runs, and then it stops.',
        [['file', 'New photo', 'the event'], ['gear', 'Function', 'runs for a moment'], ['box', 'Small copy', 'saved', 'ok']], 'When is serverless a poor choice?', 'For work that runs all the time or for very long. A server or container is often cheaper then.',
        ['Azure Functions', 'azure/azure-functions/functions-overview'], ['AWS Lambda', 'lambda/latest/dg/welcome.html'], 'Run code when a file arrives'),
      t('events', 'Queues and events', 'core', 'One program leaves a message and another picks it up later. Neither has to wait for the other.', 'The email service is down for ten minutes. Orders keep coming in, and the emails go out when it is back.', 'The queue keeps the messages safe until somebody is ready.',
        [['service', 'Shop', 'leaves a message'], ['mail', 'Queue', 'keeps it safe', 'ok'], ['service', 'Email service', 'picks it up later']], 'The same message arrives twice. What must your program do?', 'Handle it safely, for example by checking whether that order is already done.',
        ['Azure Service Bus', 'azure/service-bus-messaging/service-bus-messaging-overview'], ['Amazon SQS', 'AWSSimpleQueueService/latest/SQSDeveloperGuide/welcome.html'], 'Run code when a file arrives'),
    ],
  },
  // ---------------------------------------------------------------- advanced
  {
    id: 'kubernetes', tier: 'advanced', title: 'Kubernetes', goal: 'Run many containers and repair them when they fail.',
    topics: [
      t('kubernetes', 'Kubernetes', 'core', 'Kubernetes runs containers on many servers. You say "keep three copies running", and it replaces a copy that stops.', 'A server dies at 04:00. Kubernetes starts its containers somewhere else and nobody has to get up.', 'You say what you want. Kubernetes keeps it that way.',
        [['file', 'Your wish', 'three copies'], ['gear', 'Kubernetes', 'compares and repairs'], ['box', 'Three copies', 'always', 'ok']], 'What is a pod?', 'The smallest unit in Kubernetes: one or more containers that run together.',
        ['Kubernetes core concepts', 'azure/aks/core-aks-concepts'], ['What is Kubernetes?', 'https://aws.amazon.com/kubernetes/'], 'Roll out and roll back on local Kubernetes'),
      t('managed-kubernetes', 'Managed Kubernetes', 'core', 'The provider runs the control part of Kubernetes for you. You look after your apps and usually the servers they run on.', 'Your team spends more time on Kubernetes than on the product. A managed cluster takes part of that work away.', 'The provider runs the brain. You run the apps.',
        [['gear', 'Control part', 'run by the provider'], ['server', 'Servers', 'your choice of size'], ['box', 'Your apps', 'your work']], 'A small team has two containers. Do they need Kubernetes?', 'Probably not. A simpler container service costs less time and money.',
        ['Azure Kubernetes Service', 'azure/aks/what-is-aks'], ['Amazon EKS', 'eks/latest/userguide/what-is-eks.html'], 'Run the same app on AKS'),
      t('gitops', 'GitOps', 'core', 'Git holds the wanted state of the system. A tool watches Git and makes the cluster match it.', 'Somebody changes production by hand. The tool notices and puts back what Git says.', 'What is in Git is what runs.',
        [['branch', 'Git', 'the wanted state'], ['gear', 'Flux or Argo CD', 'compares all the time'], ['box', 'Cluster', 'made to match', 'ok']], 'How do you undo a release with GitOps?', 'You undo the change in Git. The tool then brings the cluster back.',
        ['GitOps with Flux v2', 'azure/azure-arc/kubernetes/conceptual-gitops-flux2'], ['GitOps on Amazon EKS', 'prescriptive-guidance/latest/eks-gitops-tools/introduction.html'], 'linux/git-undo-release', 'Let Git control the cluster'),
      t('microservices', 'Microservices', 'core', 'One large program is split into small services that talk to each other. Teams can release on their own, but there are more parts that can fail.', 'The search team releases five times a day and does not wait for the payment team.', 'Small parts, each with its own release.',
        [['service', 'Shop', 'calls the others'], ['service', 'Search', 'one team'], ['service', 'Payments', 'another team']], 'What gets harder with microservices?', 'Finding a fault. One request passes through many services, so you need good logs and traces.',
        ['Microservices architecture style', 'azure/architecture/guide/architecture-styles/microservices'], ['Microservices on AWS', 'whitepapers/latest/microservices-on-aws/microservices-on-aws.html'], 'Run the same app on AKS'),
      t('service-mesh', 'Service mesh', 'extra', 'A service mesh controls the traffic between many small services. It encrypts and measures it without a change in your code.', 'A company has 80 services and must prove that all traffic between them is encrypted.', 'A helper beside each service handles the traffic.',
        [['service', 'Service A', 'with a helper'], ['lock', 'Mesh', 'encrypts and measures'], ['service', 'Service B', 'with a helper']], 'Should you start with a service mesh?', 'No. Add it when you have many services and a clear problem that it solves.',
        ['Istio add-on for AKS', 'azure/aks/istio-about'], ['Amazon VPC Lattice', 'vpc-lattice/latest/ug/what-is-vpc-lattice.html']),
    ],
  },
  {
    id: 'reliability', tier: 'advanced', title: 'Handle real trouble', goal: 'Stay calm in an incident and bring the service back.',
    topics: [
      t('incidents', 'Incident response', 'core', 'An incident is a problem that hurts users now. First bring the service back, then look for the deeper cause, then write down what you learned.', 'The shop fails at 02:00. You go back to the last version, tell the team, and find the cause in the morning.', 'Restore first. Explain later.',
        [['mail', 'Alert', 'users have a problem', 'bad'], ['person', 'You', 'restore the service'], ['file', 'Review', 'what we learned', 'ok']], 'Why does a good review not blame a person?', 'People hide mistakes when they fear blame. The goal is to change the system so that it cannot happen again.',
        ['Incident management', 'azure/well-architected/design-guides/incident-management'], ['Incident management', 'wellarchitected/latest/operational-excellence-pillar/ops_event_response_event_incident_problem_process.html'], 'linux/night-incident', 'Lead an incident from alert to review'),
      t('disaster-recovery', 'Disaster recovery', 'core', 'This is the plan for the day when a whole region is lost. A cheap plan restores from backup. A costly one keeps a second system running.', 'The director asks: "How long are we offline if the region fails?" You have tested it, so you know.', 'Choose the plan by what an hour offline costs.',
        [['globe', 'Main region', 'lost', 'bad'], ['shield', 'Your plan', 'tested before'], ['globe', 'Second region', 'takes over', 'ok']], 'Is a copy in a second zone enough for this?', 'Not for a lost region. Zones protect you from one building failing, not from the whole region.',
        ['Disaster recovery strategies', 'azure/well-architected/reliability/disaster-recovery'], ['Disaster recovery on AWS', 'whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-workloads-on-aws.html'], 'linux/restore-backup', 'Restore a server and time it'),
      t('reliability-goals', 'Reliability goals', 'core', 'You agree on a number, such as 99.9% of requests work. The small rest is your room for mistakes and risky changes.', 'The team used up its room for errors this month. It stops new features and repairs the weak parts.', 'A number ends the argument about "good enough".',
        [['clock', 'Goal', '99.9% must work'], ['gear', 'Measure', 'real requests'], ['branch', 'Decide', 'new features or repairs']], 'Why not aim for 100%?', 'Each extra nine costs much more, and users often cannot notice the difference.',
        ['Reliability targets', 'azure/well-architected/reliability/metrics'], ['Service level objectives', 'AmazonCloudWatch/latest/monitoring/CloudWatch-ServiceLevelObjectives.html'], 'Capstone: run a service end to end'),
    ],
  },
  {
    id: 'company-scale', tier: 'advanced', title: 'Run it for a company', goal: 'Set rules, control cost and work with several teams.',
    topics: [
      t('governance', 'Rules for the whole cloud', 'core', 'Policies are automatic rules, for example "no public storage" or "every server needs an owner". The cloud refuses what breaks them.', 'Twenty teams create servers. One rule keeps all of them in approved regions.', 'The rule works even when nobody is watching.',
        [['person', 'Any team', 'asks for public storage'], ['shield', 'Policy', 'checks the rule'], ['lock', 'Refused', 'with a reason', 'ok']], 'Why is a policy better than a written guideline?', 'A policy stops the mistake at once. A guideline only helps when people read it.',
        ['Azure Policy', 'azure/governance/policy/overview'], ['AWS Organizations policies', 'organizations/latest/userguide/orgs_manage_policies.html'], 'Block risky resources with policy'),
      t('landing-zones', 'Landing zones', 'core', 'A landing zone is a prepared cloud area with networks, access and rules already in place. New projects start inside it.', 'A new team needs a place to work. It gets a safe area the same day and does not build everything again.', 'The foundation is ready before the first app arrives.',
        [['shield', 'Rules and access', 'prepared once'], ['folder', 'Area for a team', 'ready to use', 'ok'], ['service', 'Their app', 'starts quickly']], 'Why do companies keep production apart from test?', 'A mistake in a test must not reach customers, and each area can have its own access and budget.',
        ['Azure landing zones', 'azure/cloud-adoption-framework/ready/landing-zone/'], ['AWS Control Tower', 'controltower/latest/userguide/what-is-control-tower.html'], 'Promote one change from dev to production'),
      t('compliance', 'Privacy and compliance', 'core', 'Some laws and standards say how you must handle data. You have to follow them and also prove it.', 'An auditor asks who opened customer records in March. Your logs give the answer.', 'Doing it right is half of the work. The proof is the other half.',
        [['file', 'Rule', 'for example GDPR'], ['shield', 'Your controls', 'access, encryption'], ['folder', 'Proof', 'logs and reports', 'ok']], 'The provider has a certificate. Is your app compliant too?', 'No. The certificate covers the provider’s part. Yours still depends on how you build and run it.',
        ['Azure compliance documentation', 'azure/compliance/'], ['AWS Artifact', 'artifact/latest/ug/what-is-aws-artifact.html']),
      t('finops', 'Control the cost', 'core', 'FinOps means that engineers and finance look at the bill together. You find waste, choose fitting sizes and compare cost with value.', 'The bill grew by 30%. You find old disks that nobody uses and delete them after asking the owners.', 'Look, improve, and look again every month.',
        [['file', 'Bill', 'who spends what?'], ['gear', 'Right size', 'remove waste'], ['shield', 'Still reliable', 'checked', 'ok']], 'What do you check before you make a server smaller?', 'Its real use over several weeks, also at the busiest time, and who depends on it.',
        ['What is FinOps?', 'cloud-computing/finops/overview'], ['Cost optimization on AWS', 'wellarchitected/latest/framework/cost-optimization.html'], 'Cut the bill without hurting the service'),
      t('ai-services', 'AI services', 'core', 'Cloud providers offer ready AI models that your app can call. A cloud engineer gives them safe access, watches them and controls their cost.', 'A team adds a chat helper. You keep its data private, set a limit on use and watch what it costs.', 'The model is new. Access, monitoring and cost are the work you already know.',
        [['service', 'Your app', 'asks a question'], ['shield', 'Access and limits', 'your work'], ['gear', 'AI model', 'answers']], 'Which costs do you watch with an AI model?', 'Mostly how much text goes in and out, because many models charge for that.',
        ['Microsoft Foundry', 'azure/foundry/what-is-foundry'], ['Amazon Bedrock', 'bedrock/latest/userguide/what-is-bedrock.html'], 'Check the work of an AI operations agent'),
      t('edge', 'Edge computing', 'extra', 'Edge computing does the work close to where the data is made, for example inside a factory, and not far away in the cloud.', 'A camera must stop a machine at once. Asking the cloud takes too long, so a small computer beside it decides.', 'Fast decisions happen nearby. The cloud gets the summary.',
        [['gear', 'Machine', 'makes data'], ['server', 'Small computer', 'decides at once', 'ok'], ['globe', 'Cloud', 'gets the summary']], 'Name two reasons to use the edge.', 'A very fast answer, and work that must continue when the internet is down.',
        ['Azure IoT Edge', 'azure/iot-edge/about-iot-edge'], ['AWS IoT Greengrass', 'greengrass/v2/developerguide/what-is-iot-greengrass.html']),
      t('data-centres', 'Inside a data centre', 'extra', 'A data centre is a building full of servers, with its own power, cooling and network. The provider runs it, so you rarely need the details.', 'An interviewer asks what is behind a zone. You can explain: one or more buildings with their own power, cooling and network.', 'You rent a small part of this building.',
        [['service', 'Power and cooling', 'always on'], ['server', 'Rows of servers', 'the hardware'], ['link', 'Network', 'joins them to the world']], 'Do cloud engineers repair servers in these buildings?', 'Normally not. The staff of the provider do that.',
        ['Azure global infrastructure', 'training/modules/describe-core-architectural-components-of-azure/'], ['AWS data centers', 'https://aws.amazon.com/trust-center/data-center/']),
      t('lock-in', 'Depending on one provider', 'extra', 'The more special services you use, the harder it is to leave a provider. This is called lock-in. It is a choice and not always a mistake.', 'A manager wants to use two clouds "to be safe". You compare the extra work with the real risk.', 'Special services save time now and make a move harder later.',
        [['service', 'Your app', 'uses special parts'], ['link', 'One provider', 'quick to build', 'ok'], ['globe', 'Another provider', 'hard to move to']], 'What makes a later move easier?', 'Common standards, such as containers, PostgreSQL and Terraform, and keeping special parts in one place.',
        ['Multicloud with Azure Arc', 'azure/azure-arc/overview'], ['AWS multicloud', 'https://aws.amazon.com/multicloud/']),
    ],
  },
];

export const topics = stages.flatMap((s) => s.topics.map((x) => ({ ...x, stage: s })));

/** One official exam per level. They are optional. Codes checked 16 December 2026. */
export const exams: Record<TierId, { azure: Service; aws: Service }> = {
  beginner: {
    azure: { name: 'AZ-900, Azure Fundamentals', url: 'https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/' },
    aws: { name: 'CLF-C02, AWS Cloud Practitioner', url: 'https://aws.amazon.com/certification/certified-cloud-practitioner/' },
  },
  intermediate: {
    azure: { name: 'AZ-104, Azure Administrator', url: 'https://learn.microsoft.com/en-us/credentials/certifications/azure-administrator/' },
    aws: { name: 'SOA-C03, AWS CloudOps Engineer', url: 'https://aws.amazon.com/certification/certified-cloudops-engineer-associate/' },
  },
  advanced: {
    azure: { name: 'AZ-305, Azure Solutions Architect', url: 'https://learn.microsoft.com/en-us/credentials/certifications/azure-solutions-architect/' },
    aws: { name: 'SAP-C02, AWS Solutions Architect Professional', url: 'https://aws.amazon.com/certification/certified-solutions-architect-professional/' },
  },
};
