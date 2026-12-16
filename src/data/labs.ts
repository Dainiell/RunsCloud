/** Complete Azure labs. The build fails if a lab breaks a rule in labSchema. */
import { z } from 'zod';

const learn = (path: string) => `https://learn.microsoft.com/en-us${path}`;
const text = z.string().min(1);
const source = z.object({ title: text, url: z.url().startsWith('https://') });
/** `see` is what the learner should get, so nobody has to guess whether a step worked. */
const command = z.object({ title: text, why: text, code: text, see: text });

export const labSchema = z.object({
  id: z.string().regex(/^[a-z-]+$/),
  /** Position of its group in roadmap.ts. The group decides the level. */
  group: z.number().int().min(0).max(6),
  title: text,
  summary: text,
  minutes: z.number().positive(),
  cost: z.object({ short: text, detail: text }),
  skills: z.array(text).min(1),
  exam: text,
  /** 'untested' until somebody runs the whole lab in a real account. */
  status: z.enum(['untested', 'tested']),
  docsChecked: z.iso.date(),
  ticket: z.object({ from: text, ask: text, why: text, accept: z.array(text).min(2) }),
  before: z.array(text).min(1),
  console: z.array(z.object({ title: text, steps: z.array(text).min(1), see: text })).min(2),
  cli: z.array(command).min(3),
  terraform: z.object({ intro: text, files: z.array(text).min(1), steps: z.array(command).min(2) }),
  hints: z.array(text).length(3),
  solution: z.array(text).min(1),
  verify: text,
  /** Files to download, besides check.py. */
  needs: z.array(text).min(1),
  /** Gives the names back after the window was closed, because a new window forgets them. */
  again: text.optional(),
  fault: z.object({ ticket: text, plant: text, hints: z.array(text).min(2), fix: text, fixCode: text.optional() }),
  teardown: z.array(command).min(1),
  evidence: z.array(text).min(2),
  interview: z.array(z.object({ q: text, a: text })).length(3),
  sources: z.array(source).min(3),
});
export type Lab = z.infer<typeof labSchema>;

const CHECKED = '2026-12-16';
const planCode = 'terraform init\nterraform plan -out plan.tfplan';

const list: Lab[] = [
  {
    id: 'account-safety',
    group: 0,
    title: 'Make a new Azure account safe',
    summary: 'Turn on MFA, create a daily account with limited rights, and set up cost emails.',
    minutes: 60,
    cost: { short: '$0.00', detail: 'Nothing in this lab is billed. It creates an account, role assignments and a budget.' },
    skills: ['identity', 'cost'],
    exam: 'AZ-104: manage Azure identities and governance',
    status: 'untested',
    docsChecked: CHECKED,
    ticket: {
      from: 'Engineering manager',
      ask: 'We have a new Azure subscription. Before anyone builds in it, protect sign-in, stop daily work from using the account that owns everything, and make sure somebody gets an email before spending passes 10 US dollars.',
      why: 'One stolen owner account can delete every system or run up a bill overnight.',
      accept: [
        'MFA protects every sign-in',
        'Daily work uses a separate account that is not a Global Administrator and not an Owner',
        'The daily account can grant access to storage data only, not to itself as an administrator',
        'A monthly budget emails a real person at 50%, 80% and 100%',
      ],
    },
    before: [
      'An Azure account. Creating one needs a phone number and a payment card, which you enter on Microsoft’s site only.',
      'An authenticator app on your phone.',
      'A Bash shell. On Windows, run wsl --install in PowerShell as administrator and use Ubuntu. On a Mac, use Terminal.',
      'Azure CLI and Python 3 inside that shell.',
    ],
    console: [
      {
        title: 'Protect the first account',
        steps: [
          'Sign in to the Microsoft Entra admin center at entra.microsoft.com with the account that created the subscription.',
          'Open Entra ID, then Overview, then Properties, and select Manage security defaults.',
          'Make sure security defaults is set to Enabled. New directories normally have it on already.',
          'Open your Security info page at mysignins.microsoft.com and add your authenticator app.',
        ],
        see: 'Security defaults says Enabled, and your authenticator app is in the list on the Security info page.',
      },
      {
        title: 'Create the account for daily work',
        steps: [
          'In the Entra admin center, open Entra ID, then Users.',
          'Select New user, then Create new user.',
          'Use the user principal name learner, keep the suggested domain, and store the generated password in your password manager.',
          'Do not give this account any directory role. Select Review + create.',
        ],
        see: 'learner is in the list of users.',
      },
      {
        title: 'Give it only the access it needs',
        steps: [
          'Open portal.azure.com, go to Subscriptions and select yours.',
          'Open Access control (IAM), then Add, then Add role assignment.',
          'On the Privileged administrator roles tab, select Contributor. Add learner on the Members tab, then select Review + assign.',
          'Add a second assignment: Role Based Access Control Administrator, also for learner.',
          'On its Conditions tab, choose the option that allows only selected roles to selected principals. Use the template that limits roles, and pick Storage Blob Data Contributor and Storage Blob Data Reader.',
          'Review the condition, then assign the role.',
        ],
        see: 'On the Role assignments tab, learner appears with two roles: Contributor and Role Based Access Control Administrator.',
      },
      {
        title: 'Set up cost emails',
        steps: [
          'In your subscription, select Budgets in the menu, then Add.',
          'Name it budget-learning, choose a monthly reset and set the amount to 10.',
          'Add alerts of type Actual at 50%, 80% and 100%, and one of type Forecasted at 100%.',
          'Enter an email address you read every day, then select Create.',
          'If Azure refuses, wait. A new subscription can take up to 48 hours before budgets work.',
        ],
        see: 'budget-learning is in the list of budgets, with the amount 10.',
      },
      {
        title: 'Switch to the daily account',
        steps: [
          'Sign out, then sign in as learner. Change the password and register MFA when Azure asks.',
          'From now on, use learner for every lab. Keep the first account for emergencies.',
        ],
        see: 'The portal shows learner in the top right corner.',
      },
    ],
    cli: [
      { title: 'Sign in as learner', why: 'The browser window opens for your password and MFA. This site never sees either.', code: 'az login\naz account show --query "{subscription:name, state:state}" --output table', see: 'A small table with the name of your subscription and the state Enabled.' },
      { title: 'Review the access you have', why: 'You should see Contributor and Role Based Access Control Administrator, and no Owner.', code: 'ME=$(az ad signed-in-user show --query id --output tsv)\naz role assignment list --assignee "$ME" --query "[].{role:roleDefinitionName, condition:condition != null}" --output table', see: 'Two lines. Contributor has the condition False, and Role Based Access Control Administrator has the condition True.' },
      { title: 'Confirm you hold no directory role', why: 'An empty list is the right answer.', code: 'az rest --method get \\\n  --url "https://graph.microsoft.com/v1.0/me/memberOf/microsoft.graph.directoryRole" \\\n  --query "value[].displayName" --output tsv', see: 'Nothing at all. No text means no directory role, and that is what you want.' },
      { title: 'Read the budget and its alerts', why: 'The az consumption commands cannot set alerts, so read the budget from the Azure management API.', code: 'SUB=$(az account show --query id --output tsv)\naz rest --method get \\\n  --url "https://management.azure.com/subscriptions/$SUB/providers/Microsoft.Consumption/budgets?api-version=2026-06-01" \\\n  --query \'value[].{name:name, amount:properties.amount, alerts:length(keys(properties.notifications || `{}`))}\' \\\n  --output table', see: 'One line: budget-learning, the amount 10, and 4 alerts.' },
    ],
    terraform: {
      intro: 'Write the budget as code, so a new subscription gets the same protection every time. It creates a second budget next to the one from the portal. Keep the account setup manual: passwords do not belong in Terraform state.',
      files: ['main.tf'],
      steps: [
        { title: 'Check what will be created', why: 'Read the plan. It must say 1 to add, 0 to change, 0 to destroy.', code: 'export ARM_SUBSCRIPTION_ID=$(az account show --query id --output tsv)\nread -r -p "Alert email: " TF_VAR_alert_email && export TF_VAR_alert_email\nexport TF_VAR_start_date="$(date +%Y-%m-01)T00:00:00Z"\n' + planCode, see: 'A line that says Plan: 1 to add, 0 to change, 0 to destroy.' },
        { title: 'Apply exactly that plan', why: 'Applying the saved file means nothing can change between review and creation.', code: 'terraform apply plan.tfplan\nrm plan.tfplan', see: 'Apply complete! Resources: 1 added. The new budget is also in the portal.' },
      ],
    },
    hints: [
      'There are two separate role systems. Entra roles, such as Global Administrator, control the directory. Azure roles, such as Contributor, control resources. Check both.',
      'Contributor can build almost everything but cannot grant access. That is why learner needs a second, limited role.',
      'An alert needs a threshold and a person. A budget without both stays silent.',
    ],
    solution: [
      'Security defaults enforce MFA for everyone in the directory, including the first account.',
      'learner holds Contributor and a conditional Role Based Access Control Administrator at subscription scope. It holds no Entra role.',
      'budget-learning is monthly, 10 US dollars, with Actual alerts at 50%, 80% and 100% and a Forecasted alert at 100%.',
    ],
    verify: 'python3 check.py account-safety',
    needs: ['main.tf'],
    fault: {
      ticket: 'Finance created a budget with a script last month. Spending passed it, and nobody got an email. Find out why and make sure it cannot happen again.',
      plant: 'az consumption budget create --budget-name budget-from-script \\\n  --amount 1 --category cost --time-grain monthly \\\n  --start-date "$(date +%Y-%m-01)" --end-date "$(($(date +%Y) + 1))-$(date +%m)-01"',
      hints: ['Run the budget command from the CLI pass again and compare the two budgets.', 'One of them has no alerts. Look at which options az consumption budget create offers.'],
      fix: 'The command creates a budget but has no option for alerts, so nobody could ever be told. Delete that budget and create it in the portal or with Terraform, where the alerts are part of the definition. Then add a check that fails when a budget has no alert, as check.py does.',
      fixCode: 'az consumption budget delete --budget-name budget-from-script',
    },
    teardown: [
      { title: 'Remove the Terraform budget', why: 'Keep the portal budget and the learner account. You need both for every later lab.', code: 'terraform destroy', see: 'Terraform lists what it will delete and asks you. Type yes. At the end it says Destroy complete!' },
      { title: 'Confirm what is left', why: 'It should find no resource groups from a lab.', code: 'python3 check.py teardown', see: 'Every line begins with PASS.' },
    ],
    evidence: [
      'main.tf in a public repository, with no email address, subscription ID or state file in it',
      'A one-page access design: who has which role, at which scope, and why',
      'A screenshot of the budget alerts with every email address hidden',
    ],
    interview: [
      { q: 'What is the difference between an Entra role and an Azure role?', a: 'Entra roles manage the directory: users, groups and applications. Azure roles manage resources in subscriptions. They are granted separately.' },
      { q: 'A budget is at 100%. What stops?', a: 'Nothing. A budget sends notifications. Resources keep running and keep costing money until somebody acts or automation does.' },
      { q: 'How do you let someone grant access without making them all-powerful?', a: 'Give Role Based Access Control Administrator with a condition that limits which roles they can assign, at the smallest scope that works.' },
    ],
    sources: [
      { title: 'Security defaults in Microsoft Entra ID', url: learn('/entra/fundamentals/security-defaults') },
      { title: 'Create, invite and delete users', url: learn('/entra/fundamentals/how-to-create-delete-users') },
      { title: 'Delegate role assignment with conditions', url: learn('/azure/role-based-access-control/delegate-role-assignments-portal') },
      { title: 'Best practices for Microsoft Entra roles', url: learn('/entra/identity/role-based-access-control/best-practices') },
      { title: 'Create and manage budgets', url: learn('/azure/cost-management-billing/costs/tutorial-acm-create-budgets') },
      { title: 'az consumption budget', url: learn('/cli/azure/consumption/budget') },
      { title: 'azurerm_consumption_budget_subscription', url: 'https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/consumption_budget_subscription' },
    ],
  },
  {
    id: 'private-storage',
    group: 1,
    title: 'Store contracts that only the right people can open',
    summary: 'Build storage with no public access and no shared keys, and grant access by identity.',
    minutes: 75,
    cost: { short: 'Under $0.01', detail: 'Hot LRS blob storage in Southeast Asia costs $0.02 per GB a month and $0.05 per 10,000 writes. This lab stores a few small files. Delete it the same day.' },
    skills: ['storage', 'identity', 'iac'],
    exam: 'AZ-104: implement and manage storage',
    status: 'untested',
    docsChecked: CHECKED,
    ticket: {
      from: 'HR operations',
      ask: 'We need a place for signed contracts. Only named people may open them, nothing may be reachable from the internet without sign-in, and we must be able to recover a file that somebody deletes by mistake.',
      why: 'Today the contracts sit in a shared folder with a link that anyone can open.',
      accept: [
        'A request without sign-in gets an error, not a file',
        'Account keys do not work, so access always belongs to a person',
        'You can upload and read a file with your own identity',
        'A deleted file can be restored for 7 days',
      ],
    },
    before: ['The account safety lab, because it gives learner the right to grant storage access.', 'Azure CLI, Python 3 and Terraform in your Bash shell.', 'check.py from this page.'],
    console: [
      {
        title: 'Create the storage account',
        steps: [
          'Sign in to portal.azure.com as learner. Search for Storage accounts and select Create.',
          'Create a new resource group called rg-contracts-dev.',
          'Choose a name of 3 to 24 lower-case letters and numbers. It must be unique across all of Azure.',
          'Choose the region Southeast Asia and locally-redundant storage (LRS).',
        ],
        see: 'The form is filled in, but nothing exists yet. Do not create it now. The next step uses the other pages of the same form.',
      },
      {
        title: 'Close the unsafe ways in',
        steps: [
          'In the security settings, turn off Allow enabling anonymous access on individual containers.',
          'Turn off Enable storage account key access.',
          'Turn on Default to Microsoft Entra authorization in the Azure portal.',
          'Keep the minimum TLS version at 1.2.',
          'In the data protection settings, keep soft delete for blobs on, with 7 days.',
          'Add the tag purpose with the value learning. Select Review + create, then Create.',
        ],
        see: 'Azure says that the deployment is complete. The storage account is in the group rg-contracts-dev.',
      },
      {
        title: 'Give yourself access to the data',
        steps: [
          'Open the storage account, then Access control (IAM), then Add role assignment.',
          'Choose Storage Blob Data Contributor and select learner as the member.',
          'Wait. A new assignment can take up to 10 minutes to work.',
        ],
        see: 'On the Role assignments tab, learner has the role Storage Blob Data Contributor.',
      },
      {
        title: 'Test it like a user',
        steps: [
          'Open Containers, create one called contracts, and upload a small text file.',
          'Select the file and copy its URL. Open it in a private browser window. You should get an error.',
          'Delete the file. Turn on Show deleted blobs and undelete it.',
          'Run the teardown before you start the CLI pass, so you build it fresh.',
        ],
        see: 'The private window shows an error and not your file. After the undelete, the file is back in the list.',
      },
    ],
    cli: [
      { title: 'Name things once', why: 'Variables keep every later command the same for everyone.', code: 'RG=rg-contracts-dev\nLOC=southeastasia\nST=stcontracts$(date +%s | tail -c 9)\necho "$ST"', see: 'One line: stcontracts and some digits. That is the name of your storage account.' },
      { title: 'Create the account with every unsafe door closed', why: 'Safe settings at creation mean there is never an open moment.', code: 'az provider register --namespace Microsoft.Storage --wait\naz group create --name "$RG" --location "$LOC" --tags purpose=learning\naz storage account create --name "$ST" --resource-group "$RG" --location "$LOC" \\\n  --sku Standard_LRS --kind StorageV2 --min-tls-version TLS1_2 --https-only true \\\n  --allow-blob-public-access false --allow-shared-key-access false', see: 'A long text in curly brackets. Look for "provisioningState": "Succeeded".' },
      { title: 'Turn on recovery', why: 'Soft delete is what saves you on the day somebody deletes the wrong file.', code: 'az storage account blob-service-properties update \\\n  --account-name "$ST" --resource-group "$RG" \\\n  --enable-delete-retention true --delete-retention-days 7', see: 'Text in curly brackets. Under deleteRetentionPolicy, look for "days": 7 and "enabled": true.' },
      { title: 'Grant data access to yourself', why: 'Contributor manages the account. It does not let you read the files inside.', code: 'ME=$(az ad signed-in-user show --query id --output tsv)\nSCOPE=$(az storage account show --name "$ST" --resource-group "$RG" --query id --output tsv)\naz role assignment create --role "Storage Blob Data Contributor" --scope "$SCOPE" \\\n  --assignee-object-id "$ME" --assignee-principal-type User', see: 'Text in curly brackets that describes the new assignment. An error with AuthorizationFailed means that you are not signed in as learner, or that the account safety lab is not finished.' },
      { title: 'Upload a file with your identity', why: 'If this says you lack permission, wait a few minutes and run it again.', code: 'echo "Signed contract, example only" > contract.txt\naz storage container create --name contracts --account-name "$ST" --auth-mode login\naz storage blob upload --account-name "$ST" --container-name contracts \\\n  --name contract.txt --file contract.txt --auth-mode login', see: 'The container command answers "created": true. The upload ends without an error.' },
      { title: 'Prove that strangers cannot read it', why: 'You want an error status here. A 200 means the file is public.', code: 'curl -s -o /dev/null -w "%{http_code}\\n" "https://$ST.blob.core.windows.net/contracts/contract.txt"', see: 'A number that begins with 4, such as 401 or 409. That means: no entry.' },
      { title: 'Delete it, then bring it back', why: 'A recovery feature you never tried is only a hope.', code: 'az storage blob delete --account-name "$ST" --container-name contracts --name contract.txt --auth-mode login\naz storage blob undelete --account-name "$ST" --container-name contracts --name contract.txt --auth-mode login\naz storage blob list --account-name "$ST" --container-name contracts --auth-mode login --query "[].name" --output tsv', see: 'The last line says contract.txt. The file is back.' },
    ],
    terraform: {
      intro: 'The same storage as code. With shared keys off, the provider must use your identity for data, which is what storage_use_azuread does. Run the teardown for the CLI pass first.',
      files: ['main.tf'],
      steps: [
        { title: 'Check what will be created', why: 'Read every line of the plan, above all the two access settings.', code: 'export ARM_SUBSCRIPTION_ID=$(az account show --query id --output tsv)\nexport TF_VAR_storage_name=stcontracts$(date +%s | tail -c 9)\n' + planCode, see: 'A line that begins with Plan: and ends with 0 to change, 0 to destroy.' },
        { title: 'Apply exactly that plan', why: 'Then run the check script against the name Terraform prints.', code: 'terraform apply plan.tfplan\nrm plan.tfplan\nterraform output', see: 'Apply complete! The last line shows storage_name with the name of your account.' },
      ],
    },
    hints: [
      'Azure separates managing a storage account from reading the data in it. Being Contributor is not enough to open a file.',
      'Add --auth-mode login to every blob command. Without it, the CLI may try an account key, and keys are off.',
      'If access fails right after you assigned the role, wait up to 10 minutes before you change anything.',
    ],
    solution: [
      'Public access and shared key access are both off, so every request must carry a Microsoft Entra identity.',
      'learner has Storage Blob Data Contributor on this one storage account, not on the whole subscription.',
      'Blob soft delete keeps deleted files for 7 days.',
    ],
    verify: 'python3 check.py private-storage --resource-group rg-contracts-dev',
    needs: ['main.tf'],
    again: 'RG=rg-contracts-dev\nLOC=southeastasia\nST=$(az storage account list --resource-group "$RG" --query "[0].name" --output tsv)\nME=$(az ad signed-in-user show --query id --output tsv)\nSCOPE=$(az storage account show --name "$ST" --resource-group "$RG" --query id --output tsv)',
    fault: {
      ticket: 'HR can see the list of contracts since this morning but uploads fail. A colleague suggests turning account keys back on. Fix it without doing that.',
      plant: 'ASSIGNMENT=$(az role assignment list --scope "$SCOPE" --assignee "$ME" \\\n  --role "Storage Blob Data Contributor" --query "[0].id" --output tsv)\naz role assignment create --role "Storage Blob Data Reader" --scope "$SCOPE" \\\n  --assignee-object-id "$ME" --assignee-principal-type User\naz role assignment delete --ids "$ASSIGNMENT"',
      hints: ['Try to list, then try to upload. One works and one does not, so sign-in is fine and permission is not.', 'List the role assignments on the storage account and compare the role with what uploading needs.'],
      fix: 'The role became Storage Blob Data Reader, which can list and read but not write. Assign Storage Blob Data Contributor again on this storage account and remove the Reader assignment. Turning keys back on would have hidden the problem and removed the audit trail.',
      fixCode: 'az role assignment create --role "Storage Blob Data Contributor" --scope "$SCOPE" \\\n  --assignee-object-id "$ME" --assignee-principal-type User\naz role assignment delete --role "Storage Blob Data Reader" --scope "$SCOPE" --assignee "$ME"',
    },
    teardown: [
      { title: 'Delete what you built', why: 'After the console or CLI pass, delete the group. After the Terraform pass, use terraform destroy instead, so its state stays correct.', code: 'az group delete --name rg-contracts-dev --yes', see: 'The command takes a few minutes and prints nothing when it is finished.' },
      { title: 'Check that nothing is left', why: 'Deleting a group removes everything inside it. Confirm it anyway.', code: 'python3 check.py teardown', see: 'Every line begins with PASS.' },
    ],
    evidence: [
      'main.tf with a README that explains why keys and public access are off',
      'The output of check.py. It hides account names and IDs.',
      'A short note on the broken upload: symptom, cause, fix, and why you rejected the key shortcut',
    ],
    interview: [
      { q: 'Why turn off shared key access on a storage account?', a: 'A key gives full access and belongs to nobody. With identities, you can see who did what, limit each person, and remove one person without changing a key everywhere.' },
      { q: 'You are Contributor on a storage account but cannot read a blob. Why?', a: 'Contributor covers management, not data. You need a data role such as Storage Blob Data Reader.' },
      { q: 'What does soft delete protect you from, and what not?', a: 'It restores blobs deleted or overwritten within the retention period. It does not protect you when the whole storage account is deleted.' },
    ],
    sources: [
      { title: 'Create a storage account', url: learn('/azure/storage/common/storage-account-create') },
      { title: 'Assign a role for blob data', url: learn('/azure/storage/blobs/assign-azure-role-data-access') },
      { title: 'Prevent shared key authorization', url: learn('/azure/storage/common/shared-key-authorization-prevent') },
      { title: 'Prevent anonymous read access', url: learn('/azure/storage/blobs/anonymous-read-access-prevent') },
      { title: 'Soft delete for blobs', url: learn('/azure/storage/blobs/soft-delete-blob-overview') },
      { title: 'azurerm_storage_account', url: 'https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/storage_account' },
      { title: 'Azure Retail Prices API', url: learn('/rest/api/cost-management/retail-prices/azure-retail-prices') },
    ],
  },
  {
    id: 'linux-web-server',
    group: 1,
    title: 'Run a Linux web server on a network you built',
    summary: 'Create a network, a firewall and an Ubuntu server, then find out why the site went dark.',
    minutes: 90,
    cost: { short: 'About $0.02 per hour', detail: 'Southeast Asia: B2ats v2 server $0.0118 per hour, public address $0.005 per hour, and a 32 GB Standard SSD at $2.40 per month. New accounts get 750 free hours a month on this server size for 12 months. A stopped server still pays for its disk and address, so delete the group.' },
    skills: ['networking', 'compute', 'linux', 'iac'],
    exam: 'AZ-104: deploy and manage compute, and implement virtual networking',
    status: 'untested',
    docsChecked: CHECKED,
    ticket: {
      from: 'Product team',
      ask: 'We need a small web server for a status page. Everyone may open the page, but only you may sign in to the server. Build it so that we can delete it and create it again without clicking.',
      why: 'The last server was built by hand, and nobody could rebuild it after it failed.',
      accept: [
        'http://PUBLIC-ADDRESS shows the status page',
        'SSH works from your address only, with a key and no password',
        'The server configures itself at first boot',
        'Terraform can create and destroy all of it',
      ],
    },
    before: ['The account safety lab.', 'The Linux missions on failed services, ports and SSH. You use all three here.', 'Azure CLI, Python 3 and Terraform in your Bash shell.', 'cloud-init.yaml and check.py from this page.'],
    console: [
      {
        title: 'Build the network',
        steps: [
          'Sign in to portal.azure.com as learner. Search for Virtual networks and select Create.',
          'Create the resource group rg-status-dev and name the network vnet-status, in Southeast Asia.',
          'Set the address space to 10.20.0.0/16 and one subnet called snet-web with 10.20.1.0/24.',
          'Add the tag purpose with the value learning, then create it.',
        ],
        see: 'vnet-status is in the group rg-status-dev, with the subnet snet-web.',
      },
      {
        title: 'Build the firewall rules',
        steps: [
          'Search for Network security groups and create nsg-web in the same resource group and region.',
          'Add an inbound rule allow-ssh-from-me: source My IP address, port 22, TCP, priority 300, Allow.',
          'Add an inbound rule allow-http: source service tag Internet, port 80, TCP, priority 310, Allow.',
          'Open Subnets in the security group and associate it with snet-web.',
        ],
        see: 'The inbound rules list allow-ssh-from-me at 300 and allow-http at 310, above the default rules of Azure. snet-web is listed under Subnets.',
      },
      {
        title: 'Create the server',
        steps: [
          'Search for Virtual machines and create vm-status in rg-status-dev.',
          'Choose an Ubuntu Server 24.04 LTS image and the size B2ats v2. If the region has none, choose B1s.',
          'Choose SSH public key, the username azureuser, and generate a new key pair.',
          'On the disks page, choose Standard SSD.',
          'On the networking page, pick vnet-status and snet-web, a new public IP address, and no extra security group. Select the option that deletes the address and network card with the server.',
          'On the advanced page, paste the content of cloud-init.yaml into Custom data.',
          'Create it and download the private key when Azure offers it.',
        ],
        see: 'Azure says that the deployment is complete, and a key file is in your Downloads folder.',
      },
      {
        title: 'Test it',
        steps: [
          'Copy the public address from the Overview page and open http:// followed by that address. Give it a few minutes after creation.',
          'Copy the private key from your Downloads folder into the lab folder. Protect it with chmod 600 KEY, then sign in with ssh -i KEY azureuser@ADDRESS. Replace KEY with the file name and ADDRESS with the public address.',
          'On the server, run systemctl status nginx and sudo ss -tlnp.',
          'Run the teardown before you start the CLI pass.',
        ],
        see: 'The status page opens in your browser. On the server, nginx is active (running), and ss shows a line with port 80.',
      },
    ],
    cli: [
      { title: 'Name things once', why: 'The third line asks a public service for your own address, so SSH can be limited to it.', code: 'RG=rg-status-dev\nLOC=southeastasia\nMY_IP=$(curl -4 -s https://api.ipify.org)\naz provider register --namespace Microsoft.Network --wait\naz provider register --namespace Microsoft.Compute --wait', see: 'Nothing is printed when all went well. Type echo "$MY_IP" to see your own address.' },
      { title: 'Create the firewall rules first', why: 'The server must never be online without them.', code: 'az group create --name "$RG" --location "$LOC" --tags purpose=learning\naz network nsg create --resource-group "$RG" --name nsg-web\naz network nsg rule create --resource-group "$RG" --nsg-name nsg-web --name allow-ssh-from-me \\\n  --priority 300 --direction Inbound --access Allow --protocol Tcp \\\n  --source-address-prefixes "$MY_IP/32" --destination-port-ranges 22\naz network nsg rule create --resource-group "$RG" --nsg-name nsg-web --name allow-http \\\n  --priority 310 --direction Inbound --access Allow --protocol Tcp \\\n  --source-address-prefixes Internet --destination-port-ranges 80', see: 'Four blocks of text in curly brackets, and no line that begins with ERROR. The last two describe your rules, with "access": "Allow".' },
      { title: 'Create the network and attach the rules', why: 'Rules on the subnet protect every server you add later.', code: 'az network vnet create --resource-group "$RG" --name vnet-status --address-prefixes 10.20.0.0/16\naz network vnet subnet create --resource-group "$RG" --vnet-name vnet-status --name snet-web \\\n  --address-prefixes 10.20.1.0/24 --network-security-group nsg-web', see: 'Two blocks of text. The second one describes snet-web and names nsg-web.' },
      { title: 'Create the server', why: 'cloud-init.yaml installs nginx at first boot. If the size is not available, try Standard_B1s.', code: 'az vm create --resource-group "$RG" --name vm-status --image Ubuntu2404 \\\n  --size Standard_B2ats_v2 --storage-sku StandardSSD_LRS \\\n  --admin-username azureuser --generate-ssh-keys \\\n  --vnet-name vnet-status --subnet snet-web --nsg "" \\\n  --public-ip-sku Standard --custom-data cloud-init.yaml \\\n  --os-disk-delete-option Delete --nic-delete-option Delete', see: 'This takes a few minutes. Look for "powerState": "VM running" and a publicIpAddress.' },
      { title: 'Open the page', why: 'The first request can fail while the server still installs nginx.', code: 'IP=$(az vm show --resource-group "$RG" --name vm-status --show-details --query publicIps --output tsv)\ncurl --retry 10 --retry-delay 15 --retry-all-errors "http://$IP"', see: 'The HTML text of your status page. Open the same address in your browser to see it as a page.' },
      { title: 'Look inside', why: 'The same commands you practised in the Linux track.', code: 'ssh azureuser@"$IP" "cloud-init status --wait; systemctl is-active nginx; sudo ss -tlnp"', see: 'The first time, ssh asks whether you trust the server. Type yes. Then you see status: done, the word active, and a line with port 80.' },
    ],
    terraform: {
      intro: 'All of it in one file. It reads cloud-init.yaml from the same folder. Run the teardown for the CLI pass first.',
      files: ['main.tf', 'cloud-init.yaml'],
      steps: [
        { title: 'Check what will be created', why: 'If you have no key yet, run ssh-keygen -t rsa -b 4096 first. Set TF_VAR_ssh_public_key_path if your key is somewhere else.', code: 'export ARM_SUBSCRIPTION_ID=$(az account show --query id --output tsv)\nexport TF_VAR_my_ip=$(curl -4 -s https://api.ipify.org)\n' + planCode, see: 'A line that begins with Plan: and ends with 0 to change, 0 to destroy.' },
        { title: 'Apply exactly that plan', why: 'The output prints the address of the page.', code: 'terraform apply plan.tfplan\nrm plan.tfplan\nterraform output', see: 'Apply complete! The last line shows page with the address. Give the server a few minutes, then open it.' },
        { title: 'Rebuild it from nothing', why: 'This is the real test. If it comes back the same, the server is replaceable.', code: 'terraform destroy\nterraform apply', see: 'Terraform asks you twice. Type yes each time. At the end it prints the address again, and the page works.' },
      ],
    },
    hints: [
      'A standard public address blocks all inbound traffic until a security group allows it.',
      'Security group rules run from the lowest priority number up, and the first match wins.',
      'If the page does not load but SSH works, sign in and run curl http://localhost. That tells you whether the server or the network is at fault.',
    ],
    solution: [
      'One network, one subnet, and one security group attached to the subnet.',
      'Port 22 is open to your address only. Port 80 is open to everyone. Azure’s default rules block the rest.',
      'cloud-init installs nginx and writes the page, so nobody configures the server by hand.',
    ],
    verify: 'python3 check.py linux-web-server --resource-group rg-status-dev',
    needs: ['main.tf', 'cloud-init.yaml'],
    again: 'RG=rg-status-dev\nLOC=southeastasia\nMY_IP=$(curl -4 -s https://api.ipify.org)\nIP=$(az vm show --resource-group "$RG" --name vm-status --show-details --query publicIps --output tsv)',
    fault: {
      ticket: 'The status page stopped loading after last night’s change. The browser waits and then times out. SSH still works. Bring the page back.',
      plant: 'az network nsg rule create --resource-group "$RG" --nsg-name nsg-web --name temporary-block \\\n  --priority 200 --direction Inbound --access Deny --protocol Tcp \\\n  --source-address-prefixes Internet --destination-port-ranges 80',
      hints: ['Sign in and run curl http://localhost. It answers, so nginx is healthy. A timeout from outside points at the network.', 'List the rules in order of priority and read them from the top. Which one matches port 80 first?'],
      fix: 'The rule temporary-block has priority 200, so it runs before allow-http at 310 and denies the traffic. Delete it. In the review, ask why a manual change was possible at all, and let Terraform show the difference with terraform plan.',
      fixCode: 'az network nsg rule list --resource-group "$RG" --nsg-name nsg-web \\\n  --query "sort_by([], &priority)[].{priority:priority, name:name, access:access, ports:destinationPortRange}" --output table\naz network nsg rule delete --resource-group "$RG" --nsg-name nsg-web --name temporary-block',
    },
    teardown: [
      { title: 'Delete what you built', why: 'After the console or CLI pass, delete the group. After the Terraform pass, use terraform destroy instead.', code: 'az group delete --name rg-status-dev --yes', see: 'The command takes a few minutes and prints nothing when it is finished.' },
      { title: 'Check that nothing still costs money', why: 'It looks for leftover lab groups, servers, disks and public addresses.', code: 'python3 check.py teardown', see: 'Every line begins with PASS.' },
    ],
    evidence: [
      'main.tf and cloud-init.yaml with a README and a small network diagram',
      'A recording or log that shows destroy, apply and a working page',
      'A short incident note on the blocked port: symptom, test, cause, fix, prevention',
    ],
    interview: [
      { q: 'A web server is running but the page times out. How do you investigate?', a: 'Test from inside with curl to localhost. If that works, check that it listens on the network address, then the security group rules in priority order, then the address and route. A timeout usually means something drops the traffic.' },
      { q: 'Why attach a security group to the subnet instead of each server?', a: 'One place to manage, and every new server is covered from the start. Use extra rules on a network card only for a real exception.' },
      { q: 'What is cloud-init for?', a: 'It configures a server at first boot, so you can replace the server instead of repairing it by hand.' },
    ],
    sources: [
      { title: 'Create a Linux VM with the Azure CLI', url: learn('/azure/virtual-machines/linux/quick-create-cli') },
      { title: 'Create a Linux VM in the portal', url: learn('/azure/virtual-machines/linux/quick-create-portal') },
      { title: 'How network security groups work', url: learn('/azure/virtual-network/network-security-groups-overview') },
      { title: 'cloud-init support for VMs', url: learn('/azure/virtual-machines/linux/using-cloud-init') },
      { title: 'Public IP addresses', url: learn('/azure/virtual-network/ip-services/public-ip-addresses') },
      { title: 'Diagnose a traffic filter problem', url: learn('/azure/virtual-network/diagnose-network-traffic-filter-problem') },
      { title: 'azurerm_linux_virtual_machine', url: 'https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/linux_virtual_machine' },
      { title: 'Azure Retail Prices API', url: learn('/rest/api/cost-management/retail-prices/azure-retail-prices') },
    ],
  },
];

export const labs: Lab[] = list.map((l) => labSchema.parse(l));
