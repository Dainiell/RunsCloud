import { missions } from '../sim/missions';
import { labs } from './labs';
import { azure } from './roadmap';
import type { TierId } from './tiers';

/** Everything in one level, in the order to do it: Linux first, then Azure. */
export function level(tier: TierId) {
  const groups = azure.groups.map((g, n) => ({ ...g, n })).filter((g) => g.tier === tier);
  const linux = missions.filter((m) => m.tier === tier);
  const cloud = labs.filter((l) => groups.some((g) => g.n === l.group));
  return {
    linux,
    cloud,
    planned: groups.reduce((sum, g) => sum + g.labs.length, 0),
    items: [...linux.map((m) => `linux/${m.id}`), ...cloud.map((l) => `azure/${l.id}`)].map((id) => ({ id, href: `/${id}` })),
  };
}
