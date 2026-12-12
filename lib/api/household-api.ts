import {
  HOUSEHOLD_ROUTES,
  type HouseholdDetailPayload,
  type HouseholdListPayload,
  type HouseholdMemberAddInput,
  type HouseholdMemberListPayload,
  type HouseholdMemberPayload,
  type HouseholdMemberRole,
  type HouseholdUpdateInput,
} from '@smartcook/contracts';

import { authedRequest } from './authed-request';
import { stripApiPrefix } from './society-api';

function route(path: string): string {
  return stripApiPrefix(path);
}

export function listHouseholds(societyId: string): Promise<HouseholdListPayload> {
  return authedRequest<HouseholdListPayload>({
    method: 'GET',
    path: route(HOUSEHOLD_ROUTES.list(societyId)),
  });
}

export function createHousehold(
  societyId: string,
  input: { name: string; unitLabel?: string | null; addressLine?: string | null },
): Promise<HouseholdDetailPayload> {
  return authedRequest<HouseholdDetailPayload>({
    method: 'POST',
    path: route(HOUSEHOLD_ROUTES.create(societyId)),
    body: input,
  });
}

export function getHousehold(
  societyId: string,
  householdId: string,
): Promise<HouseholdDetailPayload> {
  return authedRequest<HouseholdDetailPayload>({
    method: 'GET',
    path: route(HOUSEHOLD_ROUTES.detail(societyId, householdId)),
  });
}

export function updateHousehold(
  societyId: string,
  householdId: string,
  input: HouseholdUpdateInput,
): Promise<HouseholdDetailPayload> {
  return authedRequest<HouseholdDetailPayload>({
    method: 'PATCH',
    path: route(HOUSEHOLD_ROUTES.detail(societyId, householdId)),
    body: input,
  });
}

export function archiveHousehold(
  societyId: string,
  householdId: string,
  input?: { reason?: string },
): Promise<HouseholdDetailPayload> {
  return authedRequest<HouseholdDetailPayload>({
    method: 'POST',
    path: route(HOUSEHOLD_ROUTES.archive(societyId, householdId)),
    body: input ?? {},
  });
}

export function listHouseholdMembers(
  societyId: string,
  householdId: string,
): Promise<HouseholdMemberListPayload> {
  return authedRequest<HouseholdMemberListPayload>({
    method: 'GET',
    path: route(HOUSEHOLD_ROUTES.members(societyId, householdId)),
  });
}

export function addHouseholdMember(
  societyId: string,
  householdId: string,
  input: HouseholdMemberAddInput,
): Promise<HouseholdMemberPayload> {
  return authedRequest<HouseholdMemberPayload>({
    method: 'POST',
    path: route(HOUSEHOLD_ROUTES.members(societyId, householdId)),
    body: input,
  });
}

export function updateHouseholdMember(
  societyId: string,
  householdId: string,
  membershipId: string,
  input: { role: HouseholdMemberRole; reason?: string },
): Promise<HouseholdMemberPayload> {
  return authedRequest<HouseholdMemberPayload>({
    method: 'PATCH',
    path: route(HOUSEHOLD_ROUTES.member(societyId, householdId, membershipId)),
    body: input,
  });
}

export function removeHouseholdMember(
  societyId: string,
  householdId: string,
  membershipId: string,
  input?: { reason?: string },
): Promise<{ success: true }> {
  return authedRequest<{ success: true }>({
    method: 'DELETE',
    path: route(HOUSEHOLD_ROUTES.member(societyId, householdId, membershipId)),
    body: input ?? {},
  });
}
