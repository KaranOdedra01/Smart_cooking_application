import { Types } from 'mongoose';

import { forbiddenError } from '../auth/errors';
import { normalizeEmail } from '../auth/normalize';
import {
  Household,
  HouseholdMember,
  SocietyMembership,
  User,
  type HouseholdMemberRole,
  type HouseholdMemberStatus,
  type HouseholdStatus,
} from '../models';
import { recordAudit } from '../societies/audit';
import type { SocietyContext } from '../societies/types';
import {
  householdMemberExistsError,
  householdMemberNotEligibleError,
  householdMemberNotFoundError,
  householdNotFoundError,
  lastHouseholdOwnerError,
} from './errors';
import type {
  CreateHouseholdInput,
  HouseholdContext,
  HouseholdMemberView,
  HouseholdSummary,
  HouseholdViewerRole,
  UpdateHouseholdInput,
} from './types';

function isObjectId(value: string): boolean {
  return Types.ObjectId.isValid(value);
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

interface HouseholdCounts {
  memberCount: number;
  ownerCount: number;
}

const EMPTY_COUNTS: HouseholdCounts = { memberCount: 0, ownerCount: 0 };

interface HouseholdLike {
  _id: unknown;
  societyId: unknown;
  name: string;
  unitLabel?: string | null;
  addressLine?: string | null;
  status: HouseholdStatus;
  createdBy: unknown;
  createdAt: Date;
  updatedAt: Date;
  archivedAt?: Date | null;
}

interface HouseholdMemberLike {
  _id: unknown;
  householdId: unknown;
  societyId: unknown;
  userId: unknown;
  role: HouseholdMemberRole;
  status: HouseholdMemberStatus;
  joinedAt?: Date | null;
  createdAt?: Date;
}

function serializeHousehold(
  household: HouseholdLike,
  counts: HouseholdCounts,
  viewerRole: HouseholdViewerRole,
): HouseholdSummary {
  return {
    id: String(household._id),
    societyId: String(household.societyId),
    name: household.name,
    unitLabel: household.unitLabel ?? null,
    addressLine: household.addressLine ?? null,
    status: household.status,
    createdBy: String(household.createdBy),
    memberCount: counts.memberCount,
    ownerCount: counts.ownerCount,
    viewerRole,
    createdAt: household.createdAt.toISOString(),
    updatedAt: household.updatedAt.toISOString(),
    archivedAt: household.archivedAt ? household.archivedAt.toISOString() : null,
  };
}

function serializeHouseholdMember(
  member: HouseholdMemberLike,
  user: { fullName: string; email: string } | null,
): HouseholdMemberView {
  return {
    id: String(member._id),
    householdId: String(member.householdId),
    societyId: String(member.societyId),
    userId: String(member.userId),
    fullName: user?.fullName ?? 'Unknown user',
    email: user?.email ?? '',
    role: member.role,
    status: member.status,
    joinedAt: member.joinedAt ? member.joinedAt.toISOString() : null,
    createdAt: (member.createdAt ?? new Date(0)).toISOString(),
  };
}

async function loadCounts(householdIds: string[]): Promise<Map<string, HouseholdCounts>> {
  if (householdIds.length === 0) {
    return new Map();
  }

  const rows = await HouseholdMember.aggregate<{
    _id: Types.ObjectId;
    memberCount: number;
    ownerCount: number;
  }>([
    {
      $match: {
        householdId: { $in: householdIds.map((id) => new Types.ObjectId(id)) },
        status: 'active',
      },
    },
    {
      $group: {
        _id: '$householdId',
        memberCount: { $sum: 1 },
        ownerCount: { $sum: { $cond: [{ $eq: ['$role', 'owner'] }, 1, 0] } },
      },
    },
  ]);

  return new Map(
    rows.map((row) => [
      String(row._id),
      { memberCount: row.memberCount, ownerCount: row.ownerCount },
    ]),
  );
}

function canManage(context: HouseholdContext): boolean {
  return context.isSocietyAdmin || context.householdRole === 'owner';
}

function assertManage(context: HouseholdContext): void {
  if (!canManage(context)) {
    throw forbiddenError();
  }
}

function viewerRoleFor(context: HouseholdContext): HouseholdViewerRole {
  if (context.isSocietyAdmin) {
    return 'admin';
  }
  return context.householdRole ?? 'member';
}

function countActiveOwners(householdId: string): Promise<number> {
  return HouseholdMember.countDocuments({ householdId, status: 'active', role: 'owner' });
}

function cleanOptionalText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Lists the households the caller may see within a society. Society
 * administrators see every active household for oversight; everyone else sees
 * only the households where they hold an active household membership. Cooks and
 * unrelated residents therefore receive an empty list.
 */
export async function listHouseholds(context: SocietyContext): Promise<HouseholdSummary[]> {
  if (context.role === 'admin') {
    const households = await Household.find({
      societyId: context.societyId,
      status: 'active',
    })
      .sort({ createdAt: 1 })
      .lean();
    const counts = await loadCounts(households.map((household) => String(household._id)));
    return households.map((household) =>
      serializeHousehold(household, counts.get(String(household._id)) ?? EMPTY_COUNTS, 'admin'),
    );
  }

  const memberships = await HouseholdMember.find({
    societyId: context.societyId,
    userId: context.userId,
    status: 'active',
  }).lean();
  if (memberships.length === 0) {
    return [];
  }

  const viewerById = new Map<string, HouseholdViewerRole>();
  for (const membership of memberships) {
    viewerById.set(
      String(membership.householdId),
      membership.role === 'owner' ? 'owner' : 'member',
    );
  }

  const households = await Household.find({
    _id: { $in: memberships.map((membership) => membership.householdId) },
    societyId: context.societyId,
    status: 'active',
  })
    .sort({ createdAt: 1 })
    .lean();

  const counts = await loadCounts(households.map((household) => String(household._id)));
  return households.map((household) =>
    serializeHousehold(
      household,
      counts.get(String(household._id)) ?? EMPTY_COUNTS,
      viewerById.get(String(household._id)) ?? 'member',
    ),
  );
}

/**
 * Creates a household and atomically makes the creator its first active owner.
 * Only active residents and society administrators may create households;
 * cooks are excluded because household access is not implied by society
 * membership.
 */
export async function createHousehold(
  context: SocietyContext,
  input: CreateHouseholdInput,
): Promise<HouseholdSummary> {
  if (context.role === 'cook') {
    throw forbiddenError();
  }

  const now = new Date();
  const household = await Household.create({
    societyId: context.societyId,
    name: input.name,
    unitLabel: cleanOptionalText(input.unitLabel),
    addressLine: cleanOptionalText(input.addressLine),
    status: 'active',
    createdBy: context.userId,
  });

  try {
    await HouseholdMember.create({
      householdId: household._id,
      societyId: context.societyId,
      userId: context.userId,
      role: 'owner',
      status: 'active',
      joinedAt: now,
      addedBy: context.userId,
    });
  } catch (error) {
    await Household.deleteOne({ _id: household._id });
    throw error;
  }

  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'household.created',
    targetType: 'household',
    targetId: String(household._id),
    metadata: { name: household.name },
  });
  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'household_member.added',
    targetType: 'household_member',
    targetId: String(household._id),
    metadata: { userId: context.userId, role: 'owner', initial: true },
  });

  return serializeHousehold(
    household,
    { memberCount: 1, ownerCount: 1 },
    context.role === 'admin' ? 'admin' : 'owner',
  );
}

export async function getHouseholdDetail(context: HouseholdContext): Promise<HouseholdSummary> {
  const household = await Household.findOne({
    _id: context.householdId,
    societyId: context.societyId,
    status: 'active',
  }).lean();
  if (!household) {
    throw householdNotFoundError();
  }

  const counts = (await loadCounts([context.householdId])).get(context.householdId) ?? EMPTY_COUNTS;
  return serializeHousehold(household, counts, viewerRoleFor(context));
}

export async function updateHousehold(
  context: HouseholdContext,
  input: UpdateHouseholdInput,
): Promise<HouseholdSummary> {
  assertManage(context);

  const update: Record<string, unknown> = {};
  if (input.name !== undefined) {
    update.name = input.name;
  }
  if (input.unitLabel !== undefined) {
    update.unitLabel = cleanOptionalText(input.unitLabel);
  }
  if (input.addressLine !== undefined) {
    update.addressLine = cleanOptionalText(input.addressLine);
  }

  const household = await Household.findOneAndUpdate(
    { _id: context.householdId, societyId: context.societyId, status: 'active' },
    { $set: update },
    { new: true },
  ).lean();
  if (!household) {
    throw householdNotFoundError();
  }

  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'household.updated',
    targetType: 'household',
    targetId: context.householdId,
    metadata: { fields: Object.keys(update) },
  });

  return getHouseholdDetail(context);
}

export async function archiveHousehold(
  context: HouseholdContext,
  reason?: string,
): Promise<HouseholdSummary> {
  assertManage(context);

  const now = new Date();
  const household = await Household.findOneAndUpdate(
    { _id: context.householdId, societyId: context.societyId, status: 'active' },
    { $set: { status: 'archived', archivedAt: now, archivedBy: context.userId } },
    { new: true },
  ).lean();
  if (!household) {
    throw householdNotFoundError();
  }

  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'household.archived',
    targetType: 'household',
    targetId: context.householdId,
    reason: reason ?? null,
  });

  const counts = (await loadCounts([context.householdId])).get(context.householdId) ?? EMPTY_COUNTS;
  return serializeHousehold(household, counts, viewerRoleFor(context));
}

export async function listHouseholdMembers(
  context: HouseholdContext,
): Promise<HouseholdMemberView[]> {
  const members = await HouseholdMember.find({
    householdId: context.householdId,
    societyId: context.societyId,
    status: 'active',
  }).lean();

  const users = await User.find({ _id: { $in: members.map((member) => member.userId) } }).lean();
  const userById = new Map(users.map((user) => [String(user._id), user]));

  return members
    .map((member) => serializeHouseholdMember(member, userById.get(String(member.userId)) ?? null))
    .sort((a, b) => {
      if (a.role !== b.role) {
        return a.role === 'owner' ? -1 : 1;
      }
      return a.fullName.localeCompare(b.fullName);
    });
}

/**
 * Adds an existing active society resident to the household. Cooks are not
 * eligible because household access must never be implied by a society role;
 * cook access is introduced separately through assignments. A previously
 * removed member is reactivated rather than duplicated.
 */
export async function addHouseholdMember(
  context: HouseholdContext,
  input: { email: string },
): Promise<HouseholdMemberView> {
  assertManage(context);

  const normalizedEmail = normalizeEmail(input.email);
  const user = await User.findOne({ normalizedEmail }).lean();
  if (!user) {
    throw householdMemberNotEligibleError();
  }

  const societyMembership = await SocietyMembership.findOne({
    userId: user._id,
    societyId: context.societyId,
    status: 'active',
  }).lean();
  if (!societyMembership || societyMembership.role === 'cook') {
    throw householdMemberNotEligibleError();
  }

  const now = new Date();
  const existing = await HouseholdMember.findOne({
    householdId: context.householdId,
    userId: user._id,
  }).lean();

  let member: HouseholdMemberLike | null;
  if (existing) {
    if (existing.status === 'active') {
      throw householdMemberExistsError();
    }
    member = await HouseholdMember.findOneAndUpdate(
      { _id: existing._id },
      {
        $set: {
          status: 'active',
          role: 'member',
          joinedAt: now,
          addedBy: context.userId,
          removedAt: null,
          removedBy: null,
        },
      },
      { new: true },
    ).lean();
  } else {
    try {
      member = await HouseholdMember.create({
        householdId: context.householdId,
        societyId: context.societyId,
        userId: user._id,
        role: 'member',
        status: 'active',
        joinedAt: now,
        addedBy: context.userId,
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw householdMemberExistsError();
      }
      throw error;
    }
  }

  if (!member) {
    throw householdMemberNotFoundError();
  }

  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'household_member.added',
    targetType: 'household_member',
    targetId: String(member._id),
    metadata: { householdId: context.householdId, userId: String(user._id), role: 'member' },
  });

  return serializeHouseholdMember(member, user);
}

export async function updateHouseholdMember(
  context: HouseholdContext,
  membershipId: string,
  input: { role: HouseholdMemberRole; reason?: string },
): Promise<HouseholdMemberView> {
  assertManage(context);

  if (!isObjectId(membershipId)) {
    throw householdMemberNotFoundError();
  }

  const target = await HouseholdMember.findOne({
    _id: membershipId,
    householdId: context.householdId,
    societyId: context.societyId,
  }).lean();
  if (!target || target.status !== 'active') {
    throw householdMemberNotFoundError();
  }

  if (target.role === input.role) {
    const user = await User.findById(target.userId).lean();
    return serializeHouseholdMember(target, user);
  }

  const demotingOwner = target.role === 'owner' && input.role !== 'owner';
  if (demotingOwner && (await countActiveOwners(context.householdId)) <= 1) {
    throw lastHouseholdOwnerError();
  }

  const updated = await HouseholdMember.findOneAndUpdate(
    { _id: membershipId, status: 'active' },
    { $set: { role: input.role } },
    { new: true },
  ).lean();
  if (!updated) {
    throw householdMemberNotFoundError();
  }

  // Concurrent demotions of two co-owners can both pass the pre-check. Re-check
  // after the write and roll back if this write removed the final owner, so a
  // household can never be left ownerless.
  if (demotingOwner && (await countActiveOwners(context.householdId)) === 0) {
    await HouseholdMember.updateOne({ _id: membershipId }, { $set: { role: target.role } });
    throw lastHouseholdOwnerError();
  }

  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'household_member.role_changed',
    targetType: 'household_member',
    targetId: membershipId,
    reason: input.reason ?? null,
    metadata: { from: target.role, to: input.role, householdId: context.householdId },
  });

  const user = await User.findById(updated.userId).lean();
  return serializeHouseholdMember(updated, user);
}

export async function removeHouseholdMember(
  context: HouseholdContext,
  membershipId: string,
  reason?: string,
): Promise<void> {
  assertManage(context);

  if (!isObjectId(membershipId)) {
    throw householdMemberNotFoundError();
  }

  const target = await HouseholdMember.findOne({
    _id: membershipId,
    householdId: context.householdId,
    societyId: context.societyId,
  }).lean();
  if (!target || target.status !== 'active') {
    throw householdMemberNotFoundError();
  }

  const removingOwner = target.role === 'owner';
  if (removingOwner && (await countActiveOwners(context.householdId)) <= 1) {
    throw lastHouseholdOwnerError();
  }

  const updated = await HouseholdMember.findOneAndUpdate(
    { _id: membershipId, status: 'active' },
    { $set: { status: 'removed', removedAt: new Date(), removedBy: context.userId } },
    { new: true },
  ).lean();
  if (!updated) {
    throw householdMemberNotFoundError();
  }

  if (removingOwner && (await countActiveOwners(context.householdId)) === 0) {
    await HouseholdMember.updateOne(
      { _id: membershipId },
      { $set: { status: 'active', removedAt: null, removedBy: null } },
    );
    throw lastHouseholdOwnerError();
  }

  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'household_member.removed',
    targetType: 'household_member',
    targetId: membershipId,
    reason: reason ?? null,
    metadata: { householdId: context.householdId, wasOwner: removingOwner },
  });
}
