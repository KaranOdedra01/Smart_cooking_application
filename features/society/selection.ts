import type { MembershipStatus, Role, SocietyAccess, SocietyStatus } from '@smartcook/contracts';

/**
 * A society can only become the active society when both the society itself and
 * the caller's membership are active. Suspended, removed and pending
 * memberships are never selectable.
 */
export function isSelectableSociety(access: SocietyAccess): boolean {
  return access.society.status === 'active' && access.membership.status === 'active';
}

export function selectableSocieties(societies: SocietyAccess[]): SocietyAccess[] {
  return societies.filter(isSelectableSociety);
}

export function findActiveSocietyId(active: SocietyAccess | null | undefined): string | null {
  if (!active || !isSelectableSociety(active)) {
    return null;
  }
  return active.society.id;
}

export type AutoSelectionReason = 'already-active' | 'single-society' | 'none' | 'ambiguous';

export interface AutoSelection {
  societyId: string | null;
  reason: AutoSelectionReason;
}

/**
 * Decides whether the app should auto-select a society. It never overrides a
 * valid active selection and never auto-picks when several are eligible, so a
 * user with multiple societies is always shown an explicit choice.
 */
export function decideAutoSelection(
  societies: SocietyAccess[],
  active: SocietyAccess | null | undefined,
): AutoSelection {
  const eligible = selectableSocieties(societies);
  const activeId = findActiveSocietyId(active ?? null);

  if (activeId && eligible.some((entry) => entry.society.id === activeId)) {
    return { societyId: null, reason: 'already-active' };
  }

  if (eligible.length === 1) {
    return { societyId: eligible[0]!.society.id, reason: 'single-society' };
  }

  if (eligible.length === 0) {
    return { societyId: null, reason: 'none' };
  }

  return { societyId: null, reason: 'ambiguous' };
}

export function roleLabel(role: Role): string {
  if (role === 'admin') return 'Society admin';
  if (role === 'cook') return 'Cook';
  return 'Resident';
}

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral';

export function membershipStatusTone(status: MembershipStatus): StatusTone {
  if (status === 'active') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'suspended') return 'danger';
  return 'neutral';
}

export function societyStatusTone(status: SocietyStatus): StatusTone {
  if (status === 'active') return 'success';
  if (status === 'suspended') return 'danger';
  return 'neutral';
}

export function societyLocation(access: SocietyAccess): string {
  const parts = [access.society.city, access.society.state].filter((value): value is string =>
    Boolean(value),
  );
  return parts.length > 0 ? parts.join(', ') : 'Location not set';
}
