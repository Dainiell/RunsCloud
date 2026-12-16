import { modules } from '../data/courses';
import { coreMissions } from './core-missions';
import type { Mission } from './mission';
import { moreMissions } from './more-missions';
import { starterMissions } from './starter-missions';

const all = [...starterMissions, ...coreMissions, ...moreMissions];
/** In the order of the course modules, from easy to hard. */
export const missions: Mission[] = modules.flatMap((x) => x.missions.map((id) => {
  const m = all.find((y) => y.id === id);
  if (!m || m.tier !== x.tier) throw new Error(`Module ${x.id}: ${id} is missing or has another level`);
  return m;
}));
