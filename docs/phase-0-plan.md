# Phase 0: research and plan

Checked on 2026-12-16. Status: **approved, with two changes from the owner. The Azure half of the MVP is built and waits for its first real run.**

Work is grouped into Beginner, Intermediate and Advanced, which replaces Levels 0 to 4 in section 4. Changes: Azure comes first and AWS follows, as separate tracks. Linux is its own track with 13 checked missions, not one lab. Where an older section below disagrees, `src/data/roadmap.ts` is the current roadmap.

Anything marked **UNVERIFIED** was not confirmed on an official page. Service names for Levels 2 to 4 are deliberately left generic. Each one gets confirmed against official docs when its lab is written.

## 1. Decisions that need your approval

| # | Proposal | Why |
|---|---|---|
| 1 | **Changed by the owner:** Azure first, then AWS | Azure is the owner's target. The sample still shows AWS in 63% of postings and Azure in 44%, so the AWS track stays in the plan. |
| 2 | Do not open either cloud account until its labs are ready | Azure's $200 credit lasts 30 days. The AWS free plan ends after 6 months, or earlier if the credits run out. |
| 3 | Static site with no accounts and no database | Nothing to pay for, and no learner data to protect. Progress stays in the browser. |
| 4 | Public GitHub repository | Standard GitHub Actions runners are free for public repositories, and the repository doubles as portfolio evidence. |
| 5 | Vercel Hobby while the site is non-commercial, with model training opted out | See the hosting limits in section 5. |
| 6 | MVP labs: account safety, private storage, network plus Linux server | Covers identity, storage, compute and networking at low cost. |
| 7 | Verification scripts in Python, not Bash | One script works on Windows, macOS and Linux. Python is in 60% of postings. |

## 2. Job market

### Sample

**274 postings from 232 employers**, posted 2026-10-17 to 2026-12-16. Every posting, with its link and matched skills, is in [job-sample.csv](research/job-sample.csv).

| Group | Postings | Source |
|---|---|---|
| Philippines, on-site or local employer | 6 | foundit (3), Kalibrr (3) |
| Remote, open to the Philippines | 47 | Himalayas |
| Remote, other countries | 221 | Himalayas (200), We Work Remotely (21) |

**Method.** Titles had to match cloud, DevOps, SRE, platform or infrastructure engineer. Security, sales, data, architect and manager roles were removed. Duplicates were removed and each employer was capped at 3 postings. Skills were counted by keyword match.

**Limits.**
- The local Philippine group (6) is too small to support conclusions. JobStreet and foundit search blocked automated access, and LinkedIn was not used.
- Most of the other remote jobs are restricted to specific countries. They show skill demand, not jobs you can apply for.
- A keyword match does not show whether a skill is required or only preferred.
- The title filter lets a few adjacent roles through.
- Himalayas data came from its public API. Its job pages reject automated checks, so I could not confirm that those links still open. Postings also expire.

### Most requested skills

| Skill | All (274) | Philippine groups (53) |
|---|---|---|
| Monitoring and observability | 77% | 73% |
| Infrastructure as code, any tool | 76% | 66% |
| CI/CD | 74% | 69% |
| Scripting, any language | 68% | 58% |
| Terraform | 66% | 56% |
| Kubernetes | 65% | 52% |
| AWS | 63% | 62% |
| Containers | 60% | 62% |
| Python | 60% | 52% |
| Incident response or on-call | 54% | 49% |
| Networking | 51% | 60% |
| Azure | 44% | 32% |
| Databases | 44% | 54% |
| Identity and access | 37% | 28% |
| Linux | 36% | 54% |
| GCP | 27% | 22% |
| Backup and recovery | 26% | 32% |
| Cost optimisation | 22% | 16% |
| CloudFormation or CDK | 10% | 13% |
| Bicep or ARM | 9% | 11% |

### What this means for you

- **Entry-level postings are scarce.** Only 3 of 274 titles said junior or associate, while 148 said senior, lead or similar. Where a posting stated years of experience (175 did), the median minimum was 5 and 23 asked for 2 or fewer. The years were parsed automatically, so treat them as approximate.
- The site cannot replace that experience and will say so.
- **Monitoring and incident response deserve more time** than a typical certification course gives them.
- **Terraform should start in Level 1**, which your "console, CLI, then Terraform" rule already does.
- **Your iOS background may help** with roles that combine mobile and delivery pipelines. One sampled posting asks for exactly that: [Senior Mobile & Platform Engineer](https://himalayas.app/companies/m365connect/jobs/senior-mobile-platform-engineer-ios-android-kmp-devops). One posting is an example, not a trend.

Closest matches to a first role in the sample:
- [Junior DevOps Engineer (AWS), Squadzip](https://www.kalibrr.com/c/squadzip-digital-space-explorer-inc/jobs/252940/junior-devops-engineer-aws)
- [Junior/Middle DevOps Engineer, Monitoring Support, Intetics](https://himalayas.app/companies/intetics/jobs/1141-junior-middle-devops-engineer-monitoring-support-1098490674)
- [Analyst, Cloud Engineering, Cardinal Health](https://www.foundit.com.ph/job/analyst-cloud-engineering-cardinal-health-taguig-70287841)

## 3. Certifications

| Certification | Status on 2026-12-16 | Use in the curriculum |
|---|---|---|
| AWS Cloud Practitioner, CLF-C02 | Current, 100 USD | Optional, Levels 0 to 1 |
| AWS Solutions Architect Associate, SAA-C03 | Current, 150 USD | Main AWS map, Levels 1 to 2 |
| AWS CloudOps Engineer Associate, SOA-C03 | Current, 150 USD. Replaced SysOps Administrator in 2025. | Main AWS map, Levels 2 to 4 |
| AWS DevOps Engineer Professional, DOP-C02 | Current, 300 USD | Reference only, Levels 3 to 4 |
| AWS Solutions Architect Professional, SAP-C03 | Replaced SAP-C02 in November 2026 | Not mapped |
| AWS Advanced Networking Specialty, ANS-C01 | **Retires 2026-12-31** | Excluded |
| Azure Fundamentals, AZ-900 | Current | Optional, Levels 0 to 1 |
| Azure Administrator, AZ-104 | Current, skills updated 2026-04-17 | Main Azure map, Levels 1 to 2 |
| Azure Solutions Architect Expert, AZ-305 | Current, updated 2026-04-17 | Reference only, Level 4 |
| DevOps Engineer Expert, AZ-400 | **Retires 2027-02-01** | Excluded |
| Agentic DevOps, AZ-401 | Official study guide exists | Candidate for Level 3 |
| Azure Developer AZ-204, Azure Security Engineer AZ-500 | **Retired** 2026-07-31 and 2026-08-31 | Excluded |
| Terraform Associate | Current, tests Terraform 1.12 | Levels 1 to 3 |

**UNVERIFIED:** AZ-401's beta status, release date and prerequisites. Only third-party sites gave these, and one reported that Microsoft's own pages disagreed.

Sources: [AWS Certification](https://aws.amazon.com/certification/), [AWS exam guides](https://docs.aws.amazon.com/aws-certification/latest/examguides/aws-certification-exam-guides.html), [AWS September 2026 updates](https://aws.amazon.com/blogs/training-and-certification/september-2026-new-offerings/), [Microsoft exam retirements](https://learn.microsoft.com/en-us/credentials/support/retired-certification-exams), [AZ-104 study guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-104), [AZ-305](https://learn.microsoft.com/en-us/credentials/certifications/azure-solutions-architect/), [AZ-401 study guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-401), [HashiCorp certifications](https://developer.hashicorp.com/certifications).

## 4. Skills map and curriculum

26 labs per track. Level 0 labs 2 to 5 run on the learner's computer and are shared by both tracks.

| Level | Lab | Job task practised | Main skills |
|---|---|---|---|
| 0 | **1. Account safety (MVP)** | Secure a new account and set budget alerts | Identity, cost |
| 0 | 2. Linux and shell | Diagnose a failing service from its logs | Linux, shell |
| 0 | 3. Networking | Find out why a site is unreachable | DNS, ports, routing |
| 0 | 4. Git and pull requests | Ship and revert a reviewed change | Git |
| 0 | 5. Python automation | Turn a manual report into a script | Python |
| 1 | 6. Least-privilege access | Fix an over-permissioned role | Identity |
| 1 | **7. Private storage (MVP)** | Store documents privately with controlled access | Storage, identity |
| 1 | **8. Network and Linux server (MVP)** | Run a web server on a network you built | Network, compute |
| 1 | 9. Private networking | Reach a server that has no public address | Network |
| 2 | 10. Managed database | Move an app's data off its server | Databases |
| 2 | 11. Load balancing | Remove a single point of failure | Availability |
| 2 | 12. Autoscaling | Handle a traffic spike, then scale back in | Compute |
| 2 | 13. Monitoring and alerts | Detect a fault before users report it | Observability |
| 2 | 14. Terraform modules | Turn copied configuration into a module | Terraform |
| 2 | 15. Terraform state | Recover from drift and move to remote state | Terraform |
| 3 | 16. CI pipeline | Block a broken change before merge | CI/CD |
| 3 | 17. Keyless deployment | Deploy without stored cloud keys | CI/CD, identity |
| 3 | 18. Containers | Package and publish an app image | Containers |
| 3 | 19. Kubernetes, local cluster | Deploy, roll out and roll back | Kubernetes |
| 3 | 20. Kubernetes, managed cluster | Run the same app in the cloud, briefly | Kubernetes |
| 3 | 21. Secrets | Remove a leaked secret and rotate it | Secrets |
| 3 | 22. Backup and recovery | Restore data and measure the time taken | Recovery |
| 4 | 23. Multiple environments | Promote one change from dev to production | Terraform, CI/CD |
| 4 | 24. Incident response | Work an outage and write the review | Operations |
| 4 | 25. Cost and reliability review | Cut waste without breaking the service target | Cost, reliability |
| 4 | 26. Capstone | Design, build, break, recover and tear down | All |

AZ-104 weights used for the Azure map: identity and governance 20 to 25%, storage 15 to 20%, compute 20 to 25%, networking 15 to 20%, monitoring 10 to 15%. Mapping each lab to exact AWS and Azure objectives is **UNVERIFIED** until that lab is written.

### MVP labs, per cloud

| Lab | AWS | Azure | Planted fault |
|---|---|---|---|
| 1. Account safety | Root MFA, IAM user with MFA, short-lived CLI sign-in, AWS Budgets alert | MFA, a separate user that is not a Global Administrator, scoped role, Cost Management budget | An alert that can never reach anyone |
| 7. Private storage | Private S3 bucket and a least-privilege policy | Private storage account and a scoped data role | Access denied because of wrong permission scope |
| 8. Network and server | VPC, subnet, security group, EC2 | Virtual network, subnet, security group, Linux VM | Server runs but the page does not load |

### Findings that change lab design

- **AWS Organizations ends the free plan.** Joining it automatically upgrades the account to paid ([source](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)). Lab 1 must warn about this, and Lab 23 needs a single-account design.
- **IAM Identity Center does not fit Lab 1.** Its standalone version cannot grant access to AWS accounts, and the full version needs Organizations ([source](https://docs.aws.amazon.com/singlesignon/latest/userguide/account-instances-identity-center.html)). The lab will use an IAM user with MFA and `aws login`, which gives temporary credentials and needs CLI 2.32.0 or later ([source](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html)). It will explain that AWS recommends federation for teams.
- **The free AWS account closes** when its credits or 6 months run out. Learners must save portfolio evidence before then.
- **Budgets do not stop spending.** Azure evaluates them every 24 hours and does not stop resources ([source](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets)). AWS budget data updates up to three times a day ([source](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)).
- **A new Azure subscription may wait up to 48 hours** before budgets work. Lab 1 needs a "come back later" step.
- **Azure requires MFA for CLI and Terraform changes** as well as for the portal ([source](https://learn.microsoft.com/en-us/entra/identity/authentication/concept-mandatory-multifactor-authentication)).
- **New Azure virtual networks are moving to private subnets by default**, so servers need explicit outbound access ([source](https://learn.microsoft.com/en-us/azure/virtual-network/ip-services/default-outbound-access)). Many older tutorials will fail here.

### Costs confirmed so far

| Item | Price | Source |
|---|---|---|
| AWS public IPv4 address | $0.005 per hour | [VPC pricing](https://aws.amazon.com/vpc/pricing/) |
| AWS NAT gateway, US East (Ohio) example | $0.045 per hour plus $0.045 per GB | [VPC pricing](https://aws.amazon.com/vpc/pricing/) |
| Amazon EKS cluster, standard support | $0.10 per hour, before servers | [EKS pricing](https://aws.amazon.com/eks/pricing/) |
| AKS Free tier | Free cluster management; you pay for other resources | [AKS tiers](https://learn.microsoft.com/en-us/azure/aks/free-standard-pricing-tiers) |
| AWS Budgets monitoring | Free | [Budgets pricing](https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/) |

Server, database, load balancer and Azure network prices are **UNVERIFIED**. No lab ships without a sourced estimate.

### Two exceptions to the lab template

1. **Level 0 labs on the learner's computer have no console or Terraform step.** The page will say so instead of inventing one.
2. **MFA enrolment stays manual.** Lab 1 uses Terraform only for the budget.

## 5. Tech stack

| Need | Choice | Version found | Reason |
|---|---|---|---|
| Site | Astro, with labs as typed data | 7.5.2 | Static pages with little JavaScript, which suits the speed targets |
| Language and schema | TypeScript, Zod | 6.0.3, 4.6.7 | The build fails if a lab lacks a source, cost or teardown |
| Search | Pagefind | 1.6.0 | Runs in the browser with no search service |
| Tests | Vitest, Playwright, axe | 5.1.2, 1.66.0, 4.14.1 | Logic, keyboard use and accessibility |
| Performance | Playwright | 1.66.0 | Checks LCP and CLS on three pages, on this computer |
| Labs | Terraform | 1.17.3 | AWS provider 6.75.0, Azure provider 5.16.0 |
| Lab scripts | Python standard library | Set at build | No packages to install |

- These versions build and pass the tests together on Windows with Node 24.
- INP needs real visitors to measure, so lab tests can only approximate it.
- Automated accessibility checks catch only part of WCAG 2.2 AA. I will add a manual keyboard and screen reader checklist.
- Terraform uses the Business Source License. It allows production use that does not compete with the vendor ([licence](https://raw.githubusercontent.com/hashicorp/terraform/main/LICENSE)).

### Hosting limits: Vercel Hobby

- Personal or non-commercial use only. Adding ads, payments or paid courses means moving to a paid plan or another host.
- Vercel may use Hobby content for AI model training unless you opt out in account settings.
- Vercel may remove a Hobby project or change the plan at any time. A static site can move elsewhere easily.
- Includes 100 GB of data transfer and 100 deployments per day.

Sources: [terms](https://vercel.com/legal/terms), [Hobby plan](https://vercel.com/docs/plans/hobby).

## 6. Data model

Lab content lives in Git. Learner progress lives only in the browser.

```ts
type Lab = {
  id: string; track: 'aws' | 'azure' | 'shared'; level: 0 | 1 | 2 | 3 | 4;
  title: string; prerequisites: string[]; skills: string[];
  objectives: { exam: string; objective: string; sourceId: string }[];
  ticket: { context: string; request: string; acceptance: string[] };
  minutes: number;
  cost: { estimateUsd: number | null; basis: string; creditWarning: string; sourceIds: string[] };
  methods: { console: Step[] | NotApplicable; cli: Step[] | NotApplicable; terraform: Step[] | NotApplicable };
  hints: string[]; solution: string;
  verifyScript: string;
  breakFix: { inject: string; symptom: string; hints: string[]; solution: string };
  teardown: { steps: Step[]; checkScript: string };
  portfolio: string[]; interview: [QA, QA, QA];
  sources: { id: string; url: string; lastChecked: string; supports: string }[];
  docsVerifiedOn: string;                // facts checked against official docs
  runs: { date: string; by: string; result: 'pass' | 'fail'; evidence: string }[];
  review: { needed: boolean; reason?: string; sourceUrl?: string };
};

type Progress = {                        // browser storage, with export and import
  version: 1; track: 'aws' | 'azure';
  placement: Record<string, number>;
  labs: Record<string, { stepsDone: string[]; hintsUsed: number; verified: boolean; tornDown: boolean }>;
};
```

Badges are calculated, never typed by hand:

| Badge | Rule |
|---|---|
| Untested | No passing end-to-end run in a real account |
| Needs review | The pipeline found a relevant change |
| Stale | Last passing run or docs check is over 90 days old |
| Verified | Passing run, docs check in date, no open review |

A lab is not shown as complete until its teardown check passes. Scripts use the learner's existing CLI session, only read cloud state, hide account IDs in output and send nothing to the site.

## 7. Update pipeline (after the MVP)

| Check | Source | Tested today |
|---|---|---|
| AWS changes | [What's New feed](https://aws.amazon.com/about-aws/whats-new/recent/feed/) | Works, 98 items |
| AWS docs changes | Per-service feeds, for example [IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/aws-iam-release-notes.rss) | Works |
| Azure changes | [Azure updates feed](https://www.microsoft.com/releasecommunications/api/v2/azure/rss) | Works, 57 items. Rejected a request that used a browser-style user agent. |
| Certification changes | AWS certification page, Microsoft retirement page | Works, but these are web pages and can change layout |
| Terraform providers | GitHub releases | Works |

- A change only marks a lab "Needs review". It never rewrites lab steps by itself.
- The job opens a pull request with a diff and source links. Branch protection will require your approval. Availability on a free account is **UNVERIFIED**.
- GitHub disables scheduled jobs in public repositories after 60 days without activity, and may delay or drop runs at busy times ([source](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)). The site will show the date of the last successful check, so a silent stop is visible.
- Automatic validation covers syntax and formatting. It cannot prove that a lab works in a real account.

## 8. Risks

| Risk | Impact | Response |
|---|---|---|
| **Re-testing workload.** 26 labs on two tracks means about 48 to re-run every 90 days, close to 4 a week. | Most labs end up Stale | Finish one track first and publish only what you can maintain |
| A learner is charged | Real money lost | Cost banner, short labs, mandatory teardown check, clear statement that alerts do not cap spending |
| Teardown check misses something | Ongoing charges | Tag every resource, list what the check does not cover, tell learners to check billing the next day |
| Credits expire before you finish | You pay for testing | Open accounts only when labs are ready |
| Few entry-level jobs | Learners expect too much | State it on the site; no job guarantee |
| Planted faults create a security hole | Exposed resources | Faults block access; they never open it |
| Change feeds move or break | Missed updates | Report the failure and mark the check as failed, not as "no changes" |
| Browser storage is cleared | Lost progress | Export and import |

## 9. Phase status

**Verified**
- Site: types, 146 unit tests, 109 browser tests and 5 tests of the check script with made-up Azure answers.
- Linux: all 22 missions' solutions pass their own checks in the simulator.
- Roadmap: 59 topics in three levels. Every Azure and AWS link opened its official page on 16 December 2026. No expert has reviewed the lessons.
- Command guide: 53 lessons. Every command that a mission teaches has one, and every replay runs in the simulator.
- Azure: every `az` command and option exists in Azure CLI 2.94.1. Prices come from Microsoft's public price list.

**Untested**
- All three Azure labs in a real account, including the portal steps.
- `terraform validate` and `terraform apply`. Only the syntax was checked.
- The Linux solutions on a real server.
- A screen reader, and response time with real visitors (INP).

**Unknown**
- Quota for the B2ats v2 server in a new subscription.
- Real demand in the Philippine on-site market. The sample is too small.
- AZ-401 release status and prerequisites.
- Which services the AWS free plan blocks for the later labs.

## 10. Next

1. The owner runs the three Azure labs and reports what fails.
2. Fix them and mark them Tested.
3. Build the update pipeline from section 7.
4. Add Azure labs in small batches, then start AWS.
