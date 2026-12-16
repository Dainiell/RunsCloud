import { tierIds } from '../data/tiers';
import { coreMissions } from './core-missions';
import type { Mission } from './mission';
import { moreMissions } from './more-missions';

/** The order inside each level, from easy to hard. */
const order = [
  'first-login', 'tidy-files', 'read-logs', 'compare-configs', 'permissions', 'broken-service', 'port-conflict', 'git-first-change',
  'disk-full', 'user-access', 'stuck-job', 'proxy-502', 'ssh-hardening', 'name-resolution', 'systemd-unit', 'git-undo-release',
  'backup-timer', 'restore-backup', 'health-script', 'safe-deploy', 'leaked-key', 'night-incident',
];
const place = (m: Mission) => tierIds.indexOf(m.tier) * 100 + order.indexOf(m.id);
export const missions: Mission[] = [...coreMissions, ...moreMissions].sort((a, b) => place(a) - place(b));
