import type { Icon } from './pictures';

/** The same job on both clouds. Each pair is listed in Microsoft's "Azure for AWS professionals" pages. */
export const twins: { job: string; azure: string; aws: string; icon: Icon }[] = [
  { job: 'A private network of your own', azure: 'Virtual Network', aws: 'Virtual Private Cloud (VPC)', icon: 'link' },
  { job: 'Rules for which traffic may pass', azure: 'Network security group', aws: 'Security group', icon: 'shield' },
  { job: 'A server that you rent', azure: 'Virtual Machines', aws: 'Amazon EC2', icon: 'server' },
  { job: 'A place for files', azure: 'Blob Storage', aws: 'Amazon S3', icon: 'folder' },
  { job: 'One sign-in for people', azure: 'Microsoft Entra ID', aws: 'IAM Identity Center', icon: 'person' },
  { job: 'Who may do what', azure: 'Azure role-based access control', aws: 'AWS IAM', icon: 'key' },
  { job: 'A managed database', azure: 'Azure Database for PostgreSQL', aws: 'Amazon RDS', icon: 'disk' },
  { job: 'Managed Kubernetes', azure: 'Azure Kubernetes Service', aws: 'Amazon EKS', icon: 'box' },
  { job: 'Logs, numbers and alerts', azure: 'Azure Monitor', aws: 'Amazon CloudWatch', icon: 'clock' },
  { job: 'What you spend', azure: 'Microsoft Cost Management', aws: 'AWS Billing and Cost Management', icon: 'mail' },
  { job: 'Commands instead of clicks', azure: 'Azure CLI', aws: 'AWS CLI', icon: 'gear' },
  { job: 'Infrastructure written as a file', azure: 'Bicep', aws: 'AWS CloudFormation', icon: 'file' },
];
export const twinSource = { url: 'https://learn.microsoft.com/en-us/azure/architecture/aws-professional/', title: 'Azure for AWS professionals' };
