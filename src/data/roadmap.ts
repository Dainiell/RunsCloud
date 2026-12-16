import type { TierId } from './tiers';

/** The whole route to job level. A planned lab has a job task and an official source, but no steps yet. */
export type Planned = { title: string; task: string; skills: string[]; source: string };
export type Group = { tier: TierId; title: string; goal: string; labs: Planned[] };
export type Provider = { id: 'azure' | 'aws'; name: string; groups: Group[] };

const ms = (p: string) => `https://learn.microsoft.com/en-us${p}`;
const aws = (p: string) => `https://docs.aws.amazon.com/${p}`;

/** Groups share goals, so both providers teach the same job. */
const goals = [
  ['beginner', 'Foundations', 'Work safely in an account, with Git and a first script.'],
  ['beginner', 'Core services', 'Build the storage, network and servers that most systems need.'],
  ['intermediate', 'Access and private networks', 'Give each person and app only what it needs, away from the public internet.'],
  ['intermediate', 'Production', 'Keep a system available, observed and defined in code.'],
  ['intermediate', 'Delivery', 'Ship changes through a pipeline, in containers.'],
  ['advanced', 'Kubernetes', 'Release, repair and control workloads on a cluster.'],
  ['advanced', 'Job level', 'Run several environments, handle incidents and control cost.'],
] as const;
const groups = (...labs: Planned[][]): Group[] => goals.map(([tier, title, goal], i) => ({ tier, title, goal, labs: labs[i]! }));

export const azure: Provider = {
  id: 'azure',
  name: 'Azure',
  groups: groups(
    [
      { title: 'Ship and revert a reviewed change with Git', task: 'Open a pull request, pass review, then undo a bad merge without losing history.', skills: ['git'], source: 'https://git-scm.com/book/en/v2' },
      { title: 'Turn a manual report into a Python script', task: 'List resources without an owner tag and send the result to the team.', skills: ['python', 'automation'], source: ms('/azure/developer/python/sdk/azure-sdk-overview') },
    ],
    [],
    [
      { title: 'Cut an over-powered role down to size', task: 'Find what an application really uses and replace its Contributor role.', skills: ['identity'], source: ms('/azure/role-based-access-control/built-in-roles') },
      { title: 'Let an app sign in without a password', task: 'Replace a stored key with a managed identity.', skills: ['identity', 'secrets'], source: ms('/entra/identity/managed-identities-azure-resources/overview') },
      { title: 'Reach a server that has no public address', task: 'Use Azure Bastion for people and a NAT gateway for outbound traffic.', skills: ['networking'], source: ms('/azure/bastion/bastion-overview') },
      { title: 'Make private names resolve', task: 'Fix a private endpoint that still resolves to a public address.', skills: ['networking'], source: ms('/azure/private-link/private-endpoint-overview') },
      { title: 'Connect an office to the cloud with a VPN', task: 'Join two private networks through an encrypted tunnel and prove that the traffic uses it.', skills: ['networking'], source: ms('/azure/vpn-gateway/vpn-gateway-about-vpngateways') },
    ],
    [
      { title: 'Move data off the server to PostgreSQL', task: 'Migrate a small database to a private managed server and prove that nothing was lost.', skills: ['databases'], source: ms('/azure/postgresql/overview') },
      { title: 'Store fast-changing data in a NoSQL database', task: 'Choose a good key, then find out why one query is slow and expensive.', skills: ['databases'], source: ms('/azure/cosmos-db/overview') },
      { title: 'Remove a single point of failure', task: 'Put two servers in different zones behind a load balancer and stop one.', skills: ['availability', 'networking'], source: ms('/azure/load-balancer/load-balancer-overview') },
      { title: 'Survive a traffic spike', task: 'Scale out on load, then scale back in so the cost falls too.', skills: ['compute', 'cost'], source: ms('/azure/virtual-machine-scale-sets/overview') },
      { title: 'Speed up a site with a CDN', task: 'Serve images from a nearby copy, then publish a new version without showing the old one.', skills: ['networking'], source: ms('/azure/frontdoor/front-door-overview') },
      { title: 'Notice a fault before users do', task: 'Collect logs, write a query for failed requests and alert on it.', skills: ['observability'], source: ms('/azure/azure-monitor/logs/log-query-overview') },
      { title: 'Turn copied Terraform into a module', task: 'Replace three near-identical folders with one tested module.', skills: ['iac'], source: 'https://developer.hashicorp.com/terraform/language/modules' },
      { title: 'Share Terraform state and repair drift', task: 'Move state to Azure Storage and deal with a change somebody made by hand.', skills: ['iac'], source: ms('/azure/developer/terraform/store-state-in-azure-storage') },
    ],
    [
      { title: 'Stop a broken change before it merges', task: 'Run format, validate, plan and tests on every pull request.', skills: ['cicd', 'iac'], source: 'https://docs.github.com/en/actions' },
      { title: 'Deploy without a stored cloud secret', task: 'Connect GitHub Actions to Azure with OpenID Connect.', skills: ['cicd', 'identity'], source: ms('/azure/developer/github/connect-from-azure-openid-connect') },
      { title: 'Package an app and publish the image', task: 'Build a small image that does not run as root and push it to a registry.', skills: ['containers'], source: ms('/azure/container-registry/container-registry-intro') },
      { title: 'Run a container without managing servers', task: 'Release to Azure Container Apps and send 10% of traffic to the new version.', skills: ['containers'], source: ms('/azure/container-apps/overview') },
      { title: 'Run code when a file arrives', task: 'Process uploads with a function and a queue, and handle the same message twice.', skills: ['automation', 'compute'], source: ms('/azure/azure-functions/functions-overview') },
      { title: 'Rotate a leaked secret', task: 'Move a secret to Key Vault, rotate it, and prove that the old one fails.', skills: ['secrets'], source: ms('/azure/key-vault/general/overview') },
      { title: 'Restore a server and time it', task: 'Recover from backup and compare the time with the target.', skills: ['recovery'], source: ms('/azure/backup/backup-overview') },
    ],
    [
      { title: 'Roll out and roll back on local Kubernetes', task: 'Find out why pods restart, fix it, and undo a bad release.', skills: ['kubernetes'], source: 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/' },
      { title: 'Run the same app on AKS', task: 'Give one workload access to one secret with workload identity, then delete the cluster.', skills: ['kubernetes', 'identity'], source: ms('/azure/aks/workload-identity-overview') },
      { title: 'Let Git control the cluster', task: 'Deploy through Flux and watch it undo a manual change.', skills: ['kubernetes', 'cicd'], source: ms('/azure/azure-arc/kubernetes/conceptual-gitops-flux2') },
    ],
    [
      { title: 'Promote one change from dev to production', task: 'Use the same code for three environments, with an approval before production.', skills: ['iac', 'cicd'], source: ms('/azure/cloud-adoption-framework/ready/landing-zone/') },
      { title: 'Block risky resources with policy', task: 'Refuse public storage and missing tags across a subscription.', skills: ['governance'], source: ms('/azure/governance/policy/overview') },
      { title: 'Lead an incident from alert to review', task: 'Work a fault you have not seen, post updates, and write the review.', skills: ['incident', 'observability'], source: ms('/azure/azure-monitor/fundamentals/overview') },
      { title: 'Check the work of an AI operations agent', task: 'Let an agent investigate a fault, then accept or reject its advice with evidence.', skills: ['incident', 'automation'], source: ms('/azure/sre-agent/overview') },
      { title: 'Cut the bill without hurting the service', task: 'Find waste, change it in code, and keep the reliability target.', skills: ['cost', 'availability'], source: ms('/azure/advisor/advisor-overview') },
      { title: 'Capstone: run a service end to end', task: 'Design, build, deploy, monitor, break, recover, document and delete a three-part application.', skills: ['iac', 'cicd', 'observability', 'recovery'], source: ms('/azure/well-architected/reliability/') },
    ],
  ),
};

export const awsTrack: Provider = {
  id: 'aws',
  name: 'AWS',
  groups: groups(
    [{ title: 'Make a new AWS account safe', task: 'Protect the root user, create a daily identity and set a budget alert.', skills: ['identity', 'cost'], source: aws('IAM/latest/UserGuide/best-practices.html') }],
    [
      { title: 'Store contracts that only the right people can open', task: 'Build a private S3 bucket and a policy with the least access that works.', skills: ['storage', 'identity'], source: aws('AmazonS3/latest/userguide/access-control-block-public-access.html') },
      { title: 'Run a Linux web server on a network you built', task: 'Create a VPC, a security group and an EC2 server.', skills: ['networking', 'compute', 'linux'], source: aws('vpc/latest/userguide/what-is-amazon-vpc.html') },
    ],
    [
      { title: 'Reach a private server without SSH open', task: 'Use Session Manager instead of a public port.', skills: ['networking', 'identity'], source: aws('systems-manager/latest/userguide/session-manager.html') },
    ],
    [
      { title: 'Move data off the server to RDS', task: 'Migrate to a private managed PostgreSQL database.', skills: ['databases'], source: aws('AmazonRDS/latest/UserGuide/Welcome.html') },
      { title: 'Balance and scale across zones', task: 'Use a load balancer and an Auto Scaling group, then stop a server.', skills: ['availability', 'compute'], source: aws('autoscaling/ec2/userguide/what-is-amazon-ec2-auto-scaling.html') },
      { title: 'Notice a fault before users do', task: 'Build CloudWatch alarms from real failures.', skills: ['observability'], source: aws('AmazonCloudWatch/latest/monitoring/WhatIsCloudWatch.html') },
    ],
    [
      { title: 'Deploy without a stored cloud secret', task: 'Connect GitHub Actions to an IAM role with OpenID Connect.', skills: ['cicd', 'identity'], source: 'https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws' },
      { title: 'Run containers on ECS', task: 'Publish an image and release it with no downtime.', skills: ['containers'], source: aws('AmazonECS/latest/developerguide/Welcome.html') },
      { title: 'Rotate a leaked secret', task: 'Move a secret to Secrets Manager and prove that the old one fails.', skills: ['secrets'], source: aws('secretsmanager/latest/userguide/intro.html') },
    ],
    [
      { title: 'Run the same app on EKS', task: 'Give one workload access to one secret, then delete the cluster.', skills: ['kubernetes', 'identity'], source: aws('eks/latest/userguide/what-is-eks.html') },
    ],
    [
      { title: 'Cut the bill without hurting the service', task: 'Find waste and change it in code.', skills: ['cost'], source: aws('wellarchitected/latest/cost-optimization-pillar/welcome.html') },
      { title: 'Capstone: run a service end to end', task: 'Build, deploy, monitor, break, recover, document and delete it.', skills: ['iac', 'cicd', 'observability', 'recovery'], source: aws('wellarchitected/latest/reliability-pillar/welcome.html') },
    ],
  ),
};

/** Share of 274 job postings that ask for a skill, sampled 2026-12-16. Null when it was not counted. */
export const skills: { id: string; name: string; demand: number | null }[] = [
  { id: 'observability', name: 'Monitoring and logs', demand: 77 },
  { id: 'iac', name: 'Infrastructure as code', demand: 76 },
  { id: 'cicd', name: 'CI/CD pipelines', demand: 74 },
  { id: 'shell', name: 'Shell and scripting', demand: 68 },
  { id: 'kubernetes', name: 'Kubernetes', demand: 65 },
  { id: 'containers', name: 'Containers', demand: 60 },
  { id: 'python', name: 'Python', demand: 60 },
  { id: 'incident', name: 'Incident response', demand: 54 },
  { id: 'networking', name: 'Networking', demand: 51 },
  { id: 'databases', name: 'Databases', demand: 44 },
  { id: 'identity', name: 'Identity and access', demand: 37 },
  { id: 'linux', name: 'Linux', demand: 36 },
  { id: 'recovery', name: 'Backup and recovery', demand: 26 },
  { id: 'cost', name: 'Cost control', demand: 22 },
  { id: 'storage', name: 'Storage', demand: null },
  { id: 'compute', name: 'Servers and scaling', demand: null },
  { id: 'secrets', name: 'Secrets', demand: null },
  { id: 'availability', name: 'High availability', demand: null },
  { id: 'automation', name: 'Automation', demand: null },
  { id: 'governance', name: 'Governance', demand: null },
  { id: 'git', name: 'Git', demand: null },
];
