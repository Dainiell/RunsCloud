import type { TierId } from '../data/tiers';
import type { Machine } from './machine';
import type { Shell } from './shell';

export type Check = { text: string; test: (m: Machine, sh: Shell) => boolean };
export type Mission = {
  id: string;
  title: string;
  tier: TierId;
  minutes: number;
  skills: string[];
  ticket: { from: string; ask: string; why: string };
  /** Commands worth knowing before starting. */
  learn: [command: string, meaning: string][];
  setup: (m: Machine) => void;
  checks: Check[];
  hints: string[];
  /** Each entry is typed at the prompt in order. The tests run these and expect every check to pass. */
  solution: string[];
  lesson: string;
  real: string;
  interview: { q: string; a: string }[];
  sources: { title: string; url: string }[];
};
