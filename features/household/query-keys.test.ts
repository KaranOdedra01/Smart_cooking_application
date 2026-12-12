import { describe, expect, it } from 'vitest';

import { householdKeys } from './query-keys';

describe('household query keys', () => {
  it('namespaces every key by the authenticated user', () => {
    expect(householdKeys.all('user-a')).toEqual(['households', 'user-a']);
    expect(householdKeys.all('user-b')).not.toEqual(householdKeys.all('user-a'));
  });

  it('scopes list keys by society', () => {
    const a = householdKeys.list('user-a', 'soc-1');
    const b = householdKeys.list('user-a', 'soc-2');
    expect(a).not.toEqual(b);
    expect(a).toEqual(['households', 'user-a', 'list', 'soc-1']);
  });

  it('scopes detail and member keys by household', () => {
    const detail = householdKeys.detail('user-a', 'soc-1', 'hh-1');
    const other = householdKeys.detail('user-a', 'soc-1', 'hh-2');
    expect(detail).not.toEqual(other);
    expect(detail).toEqual(['households', 'user-a', 'detail', 'soc-1', 'hh-1']);

    const members = householdKeys.members('user-a', 'soc-1', 'hh-1');
    expect(members).toEqual(['households', 'user-a', 'detail', 'soc-1', 'hh-1', 'members']);
    expect(members).not.toEqual(householdKeys.members('user-a', 'soc-1', 'hh-2'));
  });

  it('never leaks one account key into another', () => {
    const first = householdKeys.detail('user-a', 'soc-1', 'hh-1');
    const second = householdKeys.detail('user-b', 'soc-1', 'hh-1');
    expect(first).not.toEqual(second);
  });
});
