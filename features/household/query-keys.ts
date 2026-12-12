/**
 * Household query keys are namespaced by the authenticated user and then by
 * society and household. Two accounts sharing a device therefore never share
 * cached household data, and data for one society cannot be read from another.
 */
export const householdKeys = {
  all: (userId: string) => ['households', userId] as const,
  list: (userId: string, societyId: string) =>
    [...householdKeys.all(userId), 'list', societyId] as const,
  detail: (userId: string, societyId: string, householdId: string) =>
    [...householdKeys.all(userId), 'detail', societyId, householdId] as const,
  members: (userId: string, societyId: string, householdId: string) =>
    [...householdKeys.detail(userId, societyId, householdId), 'members'] as const,
};
