import { describe, expect, it } from 'vitest';

import { capabilitySummaries, foundationChecks, roleSummaries } from './content';

describe('home content', () => {
  it('describes all three platform roles exactly once', () => {
    expect(roleSummaries).toHaveLength(3);
    expect(new Set(roleSummaries.map((role) => role.key)).size).toBe(3);
  });

  it('does not contain mock booking records', () => {
    expect(Object.keys(roleSummaries[0] ?? {})).toEqual(['key', 'title', 'description']);
    expect(capabilitySummaries.every((item) => !('price' in item))).toBe(true);
  });

  it('lists the M0 foundation checks', () => {
    expect(foundationChecks.map((check) => check.key)).toEqual([
      'mobile',
      'api',
      'contracts',
      'scheduling',
    ]);
  });
});
