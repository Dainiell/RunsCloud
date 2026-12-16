import { readFileSync } from 'node:fs';
import { parse } from '@cdktf/hcl2json';
import { describe, expect, it } from 'vitest';
import { labs } from '../src/data/labs';

describe('labs', () => {
  it('parse against the schema', () => expect(labs.length).toBeGreaterThan(0));
  for (const lab of labs) {
    it(`${lab.id}: Terraform has valid syntax and no secrets`, async () => {
      const tf = readFileSync(`public/labs/${lab.id}/main.tf`, 'utf8');
      const json = (await parse('main.tf', tf)) as { resource: Record<string, unknown> };
      expect(Object.keys(json.resource).length).toBeGreaterThan(0);
      expect(tf).not.toMatch(/password\s*=|[0-9a-f]{8}-[0-9a-f]{4}-/i);
    });
    it(`${lab.id}: tears down and says what it costs`, () => {
      expect(lab.teardown.map((t) => t.code).join('\n')).toContain('check.py teardown');
      expect(lab.cost.detail.length).toBeGreaterThan(40);
    });
  }
});
