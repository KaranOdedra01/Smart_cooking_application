import { randomBytes } from 'node:crypto';

import { Types } from 'mongoose';

import {
  ActiveSocietySelection,
  AuditLog,
  BootstrapState,
  Invitation,
  Society,
  SocietyConfiguration,
  SocietyMembership,
  User,
  normalizeSocietyName,
  type InvitationStatus,
  type MembershipRole,
  type MembershipStatus,
  type SocietyDocument,
} from '../models';
import { generateInvitationToken, hashInvitationToken } from '../auth/tokens';
import { hashPassword } from '../auth/password';
import { normalizeEmail } from '../auth/normalize';
import { emailTakenError } from '../auth/errors';
import { recordAudit } from './audit';
import {
  bootstrapCompletedError,
  invitationAlreadyUsedError,
  invitationEmailMismatchError,
  invitationExpiredError,
  invitationNotFoundError,
  invitationRevokedError,
  invitationRoleForbiddenError,
  lastAdminError,
  membershipExistsError,
  membershipNotFoundError,
  selfRoleChangeError,
  societyArchivedError,
  societyNotFoundError,
  societySuspendedError,
} from './errors';
import type {
  BootstrapAdminInput,
  BootstrapSocietyInput,
  InvitationView,
  MembershipView,
  SocietyAccess,
  SocietyConfig,
  SocietyContext,
  SocietySummary,
} from './types';
import { HttpError } from '../lib/http-error';

function nowFrom(config: SocietyConfig): Date {
  return config.now?.() ?? new Date();
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function isObjectId(value: string): boolean {
  return Types.ObjectId.isValid(value);
}

export function serializeSociety(society: {
  _id: unknown;
  name: string;
  normalizedName: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  status: 'active' | 'suspended' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}): SocietySummary {
  return {
    id: String(society._id),
    name: society.name,
    normalizedName: society.normalizedName,
    address: society.address ?? null,
    city: society.city ?? null,
    state: society.state ?? null,
    postalCode: society.postalCode ?? null,
    status: society.status,
    createdAt: society.createdAt.toISOString(),
    updatedAt: society.updatedAt.toISOString(),
  };
}

function serializeMembership(
  membership: {
    _id: unknown;
    societyId: unknown;
    userId: unknown;
    role: MembershipRole;
    status: MembershipStatus;
    joinedAt?: Date | null;
    createdAt?: Date;
  },
  user: { fullName: string; email: string } | null,
): MembershipView {
  return {
    id: String(membership._id),
    societyId: String(membership.societyId),
    userId: String(membership.userId),
    fullName: user?.fullName ?? 'Unknown user',
    email: user?.email ?? '',
    role: membership.role,
    status: membership.status,
    joinedAt: membership.joinedAt ? membership.joinedAt.toISOString() : null,
    createdAt: (membership.createdAt ?? new Date(0)).toISOString(),
  };
}

async function buildAccess(
  society: Parameters<typeof serializeSociety>[0],
  membership: Parameters<typeof serializeMembership>[0],
  user: { fullName: string; email: string } | null,
): Promise<SocietyAccess> {
  return { society: serializeSociety(society), membership: serializeMembership(membership, user) };
}

/**
 * Loads a society + a user's active membership, enforcing society status. Used
 * by active-society selection and read endpoints so authorization is never
 * inferred from a client-supplied role or stored pointer.
 */
async function loadActiveAccess(userId: string, societyId: string): Promise<SocietyAccess | null> {
  if (!isObjectId(societyId)) {
    return null;
  }

  const society = await Society.findById(societyId).lean();
  // Only an active society can ever be resolved as the caller's active society.
  // A suspended society is rejected here just like an archived one, so a stale
  // pointer is cleared and a suspended society can never be (re)selected.
  if (!society || society.status !== 'active') {
    return null;
  }

  const membership = await SocietyMembership.findOne({ userId, societyId }).lean();
  if (!membership || membership.status !== 'active') {
    return null;
  }

  const user = await User.findById(userId).lean();
  return buildAccess(society, membership, user);
}

export async function listUserSocieties(userId: string): Promise<SocietyAccess[]> {
  const memberships = await SocietyMembership.find({ userId, status: 'active' })
    .sort({ createdAt: 1 })
    .lean();
  if (memberships.length === 0) {
    return [];
  }

  const societyIds = memberships.map((membership) => membership.societyId);
  const [societies, user] = await Promise.all([
    Society.find({ _id: { $in: societyIds }, status: 'active' }).lean(),
    User.findById(userId).lean(),
  ]);
  const societyById = new Map(societies.map((society) => [String(society._id), society]));

  return memberships
    .map((membership) => {
      const society = societyById.get(String(membership.societyId));
      if (!society) {
        return null;
      }
      return {
        society: serializeSociety(society),
        membership: serializeMembership(membership, user),
      } satisfies SocietyAccess;
    })
    .filter((entry): entry is SocietyAccess => entry !== null);
}

export async function getSocietyDetail(context: SocietyContext): Promise<SocietyAccess> {
  const [society, membership, user] = await Promise.all([
    Society.findById(context.societyId).lean(),
    SocietyMembership.findById(context.membershipId).lean(),
    User.findById(context.userId).lean(),
  ]);

  if (!society || !membership) {
    throw societyNotFoundError();
  }

  return buildAccess(society, membership, user);
}

export async function listMemberships(context: SocietyContext): Promise<MembershipView[]> {
  const memberships = await SocietyMembership.find({ societyId: context.societyId })
    .sort({ createdAt: 1 })
    .lean();
  const users = await User.find({ _id: { $in: memberships.map((m) => m.userId) } }).lean();
  const userById = new Map(users.map((user) => [String(user._id), user]));

  return memberships.map((membership) =>
    serializeMembership(membership, userById.get(String(membership.userId)) ?? null),
  );
}

export async function inviteMember(
  context: SocietyContext,
  input: { email: string; intendedRole: MembershipRole; reason?: string },
  config: SocietyConfig,
  options: { exposeDevelopmentToken: boolean },
): Promise<InvitationView> {
  const normalizedEmail = normalizeEmail(input.email);
  const actor = await User.findById(context.userId).lean();
  if (!actor) {
    throw societyNotFoundError();
  }

  if (actor.normalizedEmail === normalizedEmail) {
    throw invitationRoleForbiddenError();
  }

  if (input.intendedRole === 'admin' && context.role !== 'admin') {
    throw invitationRoleForbiddenError();
  }

  const now = nowFrom(config);
  const existing = await Invitation.findOne({
    societyId: context.societyId,
    normalizedEmail,
    acceptedAt: null,
    revokedAt: null,
    expiresAt: { $gt: now },
  }).lean();
  if (existing) {
    throw new HttpError(409, 'INVITATION_PENDING', 'An active invitation already exists');
  }

  const token = generateInvitationToken();
  const tokenHash = hashInvitationToken(token, config.invitationTokenPepper);
  const expiresAt = new Date(now.getTime() + config.invitationTtlSeconds * 1000);

  const invitation = await Invitation.create({
    societyId: context.societyId,
    normalizedEmail,
    intendedRole: input.intendedRole,
    tokenHash,
    expiresAt,
    invitedBy: context.userId,
  });

  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'membership.invited',
    targetType: 'invitation',
    targetId: String(invitation._id),
    reason: input.reason ?? null,
    metadata: { intendedRole: input.intendedRole },
  });

  const view: InvitationView = {
    id: String(invitation._id),
    societyId: String(invitation.societyId),
    normalizedEmail: invitation.normalizedEmail,
    intendedRole: invitation.intendedRole,
    status: 'pending',
    expiresAt: invitation.expiresAt.toISOString(),
    acceptedAt: null,
    revokedAt: null,
    createdAt: (invitation.createdAt ?? now).toISOString(),
  };

  if (options.exposeDevelopmentToken) {
    view.developmentToken = token;
  }

  return view;
}

function invitationStatusFrom(
  invitation: { acceptedAt: Date | null; revokedAt: Date | null; expiresAt: Date },
  now: Date,
): InvitationStatus {
  if (invitation.acceptedAt) {
    return 'accepted';
  }
  if (invitation.revokedAt) {
    return 'revoked';
  }
  if (invitation.expiresAt.getTime() <= now.getTime()) {
    return 'expired';
  }
  return 'pending';
}

function serializeInvitation(
  invitation: {
    _id: unknown;
    societyId: unknown;
    normalizedEmail: string;
    intendedRole: MembershipRole;
    expiresAt: Date;
    acceptedAt?: Date | null;
    revokedAt?: Date | null;
    createdAt?: Date;
  },
  now: Date,
): InvitationView {
  return {
    id: String(invitation._id),
    societyId: String(invitation.societyId),
    normalizedEmail: invitation.normalizedEmail,
    intendedRole: invitation.intendedRole,
    status: invitationStatusFrom(
      {
        acceptedAt: invitation.acceptedAt ?? null,
        revokedAt: invitation.revokedAt ?? null,
        expiresAt: invitation.expiresAt,
      },
      now,
    ),
    expiresAt: invitation.expiresAt.toISOString(),
    acceptedAt: invitation.acceptedAt ? invitation.acceptedAt.toISOString() : null,
    revokedAt: invitation.revokedAt ? invitation.revokedAt.toISOString() : null,
    createdAt: (invitation.createdAt ?? now).toISOString(),
  };
}

/**
 * Admin-only listing of a society's invitations. The token hash is never
 * selected or serialized, and raw tokens are only ever returned once at
 * creation time in development mode.
 */
export async function listInvitations(
  context: SocietyContext,
  options?: { status?: InvitationStatus; now?: Date },
): Promise<InvitationView[]> {
  const now = options?.now ?? new Date();
  const invitations = await Invitation.find({ societyId: context.societyId })
    .sort({ createdAt: -1 })
    .lean();

  const views = invitations.map((invitation) => serializeInvitation(invitation, now));
  if (!options?.status) {
    return views;
  }
  return views.filter((invitation) => invitation.status === options.status);
}

export async function revokeInvitation(
  context: SocietyContext,
  invitationId: string,
  reason?: string,
  config?: SocietyConfig,
): Promise<void> {
  if (!isObjectId(invitationId)) {
    throw invitationNotFoundError();
  }

  const now = config ? nowFrom(config) : new Date();
  const invitation = await Invitation.findOneAndUpdate(
    { _id: invitationId, societyId: context.societyId, revokedAt: null, acceptedAt: null },
    { $set: { revokedAt: now } },
    { new: false },
  );

  if (!invitation) {
    throw invitationNotFoundError();
  }

  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'membership.invitation_revoked',
    targetType: 'invitation',
    targetId: invitationId,
    reason: reason ?? null,
  });
}

export async function acceptInvitation(
  user: { id: string; normalizedEmail: string },
  societyId: string,
  invitationId: string,
  token: string,
  config: SocietyConfig,
): Promise<SocietyAccess> {
  if (!isObjectId(societyId) || !isObjectId(invitationId)) {
    throw invitationNotFoundError();
  }

  const now = nowFrom(config);
  const tokenHash = hashInvitationToken(token, config.invitationTokenPepper);
  const invitation = await Invitation.findOne({
    _id: invitationId,
    societyId,
    tokenHash,
  }).lean();

  if (!invitation) {
    throw invitationNotFoundError();
  }
  if (invitation.revokedAt) {
    throw invitationRevokedError();
  }
  if (invitation.acceptedAt) {
    throw invitationAlreadyUsedError();
  }
  if (invitation.expiresAt.getTime() <= now.getTime()) {
    throw invitationExpiredError();
  }
  if (invitation.normalizedEmail !== user.normalizedEmail) {
    throw invitationEmailMismatchError();
  }

  const society = await Society.findById(societyId).lean();
  if (!society) {
    throw societyNotFoundError();
  }
  if (society.status === 'archived') {
    throw societyArchivedError();
  }
  if (society.status === 'suspended') {
    throw societySuspendedError();
  }

  const existing = await SocietyMembership.findOne({ userId: user.id, societyId }).lean();
  if (existing && existing.status === 'active') {
    throw membershipExistsError();
  }

  const claimed = await Invitation.findOneAndUpdate(
    {
      _id: invitationId,
      societyId,
      acceptedAt: null,
      revokedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { acceptedAt: now, acceptedBy: user.id } },
    { new: false },
  );

  if (!claimed) {
    throw invitationAlreadyUsedError();
  }

  let membership;
  try {
    membership = await SocietyMembership.findOneAndUpdate(
      { userId: user.id, societyId },
      {
        $set: {
          role: invitation.intendedRole,
          status: 'active',
          joinedAt: now,
          invitedBy: invitation.invitedBy,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
  } catch (error) {
    await Invitation.updateOne(
      { _id: invitationId },
      { $set: { acceptedAt: null, acceptedBy: null } },
    );
    if (isDuplicateKeyError(error)) {
      throw membershipExistsError();
    }
    throw error;
  }

  await recordAudit({
    actorUserId: user.id,
    societyId,
    action: 'membership.invitation_accepted',
    targetType: 'membership',
    targetId: String(membership!._id),
    metadata: { role: invitation.intendedRole, invitationId },
  });
  if (invitation.intendedRole === 'admin') {
    await recordAudit({
      actorUserId: user.id,
      societyId,
      action: 'society_admin.added',
      targetType: 'user',
      targetId: user.id,
    });
  }

  return loadActiveAccess(user.id, societyId).then((access) => {
    if (!access) {
      throw societyNotFoundError();
    }
    return access;
  });
}

async function countActiveAdmins(societyId: string): Promise<number> {
  return SocietyMembership.countDocuments({ societyId, role: 'admin', status: 'active' });
}

export async function updateMembership(
  context: SocietyContext,
  membershipId: string,
  input: { role?: MembershipRole; status?: MembershipStatus; reason?: string },
  config: SocietyConfig,
): Promise<MembershipView> {
  if (!isObjectId(membershipId)) {
    throw membershipNotFoundError();
  }

  const target = await SocietyMembership.findOne({
    _id: membershipId,
    societyId: context.societyId,
  }).lean();
  if (!target) {
    throw membershipNotFoundError();
  }

  if (String(target.userId) === context.userId) {
    throw selfRoleChangeError();
  }

  const now = nowFrom(config);
  const nextRole = input.role ?? target.role;
  const nextStatus = input.status ?? target.status;
  if (nextRole === target.role && nextStatus === target.status) {
    const user = await User.findById(target.userId).lean();
    return serializeMembership(target, user);
  }

  const losesAdmin =
    target.role === 'admin' &&
    target.status === 'active' &&
    (nextRole !== 'admin' || nextStatus !== 'active');

  if (losesAdmin && (await countActiveAdmins(context.societyId)) <= 1) {
    throw lastAdminError();
  }

  const update: Record<string, unknown> = { role: nextRole, status: nextStatus };
  if (nextStatus === 'active' && target.status !== 'active') {
    update.joinedAt = target.joinedAt ?? now;
  }

  const updated = await SocietyMembership.findOneAndUpdate(
    { _id: membershipId, societyId: context.societyId },
    { $set: update },
    { new: true },
  ).lean();
  if (!updated) {
    throw membershipNotFoundError();
  }

  if (losesAdmin && (await countActiveAdmins(context.societyId)) === 0) {
    await SocietyMembership.updateOne(
      { _id: membershipId },
      { $set: { role: target.role, status: target.status } },
    );
    throw lastAdminError();
  }

  const user = await User.findById(updated.userId).lean();

  if (input.role && input.role !== target.role) {
    await recordAudit({
      actorUserId: context.userId,
      societyId: context.societyId,
      action: 'membership.role_changed',
      targetType: 'membership',
      targetId: membershipId,
      reason: input.reason ?? null,
      metadata: { from: target.role, to: input.role },
    });
    if (input.role === 'admin') {
      await recordAudit({
        actorUserId: context.userId,
        societyId: context.societyId,
        action: 'society_admin.added',
        targetType: 'user',
        targetId: String(updated.userId),
      });
    } else if (target.role === 'admin') {
      await recordAudit({
        actorUserId: context.userId,
        societyId: context.societyId,
        action: 'society_admin.removed',
        targetType: 'user',
        targetId: String(updated.userId),
      });
    }
  }

  if (input.status && input.status !== target.status) {
    const action =
      input.status === 'suspended'
        ? 'membership.suspended'
        : input.status === 'active'
          ? 'membership.reactivated'
          : input.status === 'removed'
            ? 'membership.removed'
            : 'membership.status_changed';
    await recordAudit({
      actorUserId: context.userId,
      societyId: context.societyId,
      action,
      targetType: 'membership',
      targetId: membershipId,
      reason: input.reason ?? null,
      metadata: { from: target.status, to: input.status },
    });
  }

  return serializeMembership(updated, user);
}

export async function removeMembership(
  context: SocietyContext,
  membershipId: string,
  config: SocietyConfig,
  reason?: string,
): Promise<void> {
  await updateMembership(context, membershipId, { status: 'removed', reason }, config);
}

export async function selectActiveSociety(
  userId: string,
  societyId: string,
): Promise<SocietyAccess> {
  const access = await loadActiveAccess(userId, societyId);
  if (!access) {
    const society = isObjectId(societyId) ? await Society.findById(societyId).lean() : null;
    if (society && society.status === 'suspended') {
      throw societySuspendedError();
    }
    throw societyNotFoundError();
  }

  await ActiveSocietySelection.updateOne({ userId }, { $set: { societyId } }, { upsert: true });

  return access;
}

export async function getActiveSociety(userId: string): Promise<SocietyAccess | null> {
  const selection = await ActiveSocietySelection.findOne({ userId }).lean();
  if (!selection) {
    return null;
  }

  const access = await loadActiveAccess(userId, String(selection.societyId));
  if (!access) {
    await ActiveSocietySelection.deleteOne({ userId, societyId: selection.societyId });
    return null;
  }

  return access;
}

function slugify(value: string): string {
  const base = value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  return `${base || 'society'}-${randomBytes(3).toString('hex')}`;
}

export interface BootstrapResult {
  society: SocietySummary;
  adminUserId: string;
  membershipId: string;
}

/**
 * One-time, token-guarded creation of the first society and its initial
 * administrator. A unique BootstrapState document makes concurrent or repeated
 * bootstrap attempts fail closed.
 */
export async function bootstrapSociety(
  societyInput: BootstrapSocietyInput,
  admin: BootstrapAdminInput,
  config: SocietyConfig,
): Promise<BootstrapResult> {
  const existingState = await BootstrapState.findOne({ key: 'initial_society' }).lean();
  if (existingState) {
    throw bootstrapCompletedError();
  }
  if (await AuditLog.exists({ action: 'society.bootstrap_completed' })) {
    throw bootstrapCompletedError();
  }

  const normalizedEmail = normalizeEmail(admin.email);
  if (await User.exists({ normalizedEmail })) {
    throw emailTakenError();
  }

  const now = nowFrom(config);
  const passwordHash = await hashPassword(admin.password);

  // Pre-generate IDs so the one-time guard can be claimed atomically *before*
  // any user or society document is created. The unique BootstrapState key is
  // the single source of truth: exactly one concurrent request can claim it,
  // eliminating duplicate-email races and stray users on the losing request.
  const societyObjectId = new Types.ObjectId();
  const userObjectId = new Types.ObjectId();

  try {
    await BootstrapState.create({
      key: 'initial_society',
      societyId: societyObjectId,
      actorUserId: userObjectId,
      completedAt: now,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw bootstrapCompletedError();
    }
    throw error;
  }

  let user: { _id: unknown } | null = null;
  let society: SocietyDocument | null = null;
  let membershipId = '';

  try {
    user = await User.create({
      _id: userObjectId,
      fullName: admin.fullName,
      email: admin.email.trim(),
      normalizedEmail,
      passwordHash,
      status: 'active',
    });

    society = await Society.create({
      _id: societyObjectId,
      name: societyInput.name,
      normalizedName: normalizeSocietyName(societyInput.name),
      slug: slugify(societyInput.name),
      address: societyInput.address ?? null,
      city: societyInput.city ?? null,
      state: societyInput.state ?? null,
      postalCode: societyInput.postalCode ?? null,
      status: 'active',
    });

    await SocietyConfiguration.create({ societyId: societyObjectId });

    const membership = await SocietyMembership.create({
      userId: userObjectId,
      societyId: societyObjectId,
      role: 'admin',
      status: 'active',
      joinedAt: now,
    });
    membershipId = String(membership._id);
  } catch (error) {
    await Promise.allSettled([
      Society.deleteOne({ _id: societyObjectId }),
      SocietyConfiguration.deleteOne({ societyId: societyObjectId }),
      SocietyMembership.deleteMany({ societyId: societyObjectId }),
      User.deleteOne({ _id: userObjectId }),
      BootstrapState.deleteOne({ key: 'initial_society' }),
    ]);
    if (isDuplicateKeyError(error)) {
      if (await User.exists({ normalizedEmail })) {
        throw emailTakenError();
      }
      throw bootstrapCompletedError();
    }
    throw error;
  }

  const createdUser = user!;

  await recordAudit({
    actorUserId: String(createdUser._id),
    societyId: String(society!._id),
    action: 'society.created',
    targetType: 'society',
    targetId: String(society!._id),
    metadata: { name: society!.name },
  });
  await recordAudit({
    actorUserId: String(createdUser._id),
    societyId: String(society!._id),
    action: 'society_admin.added',
    targetType: 'user',
    targetId: String(createdUser._id),
    metadata: { role: 'admin', initial: true },
  });
  await recordAudit({
    actorUserId: String(createdUser._id),
    societyId: String(society!._id),
    action: 'society.bootstrap_completed',
    targetType: 'bootstrap',
    targetId: 'initial_society',
  });

  return {
    society: serializeSociety(society!),
    adminUserId: String(user._id),
    membershipId,
  };
}

export async function changeSocietyStatus(
  context: SocietyContext,
  status: 'active' | 'suspended' | 'archived',
  config: SocietyConfig,
  reason?: string,
): Promise<SocietySummary> {
  if (context.role !== 'admin') {
    throw new HttpError(403, 'FORBIDDEN', 'You do not have permission for this action');
  }
  const now = nowFrom(config);
  const society = await Society.findOneAndUpdate(
    { _id: context.societyId },
    { $set: { status } },
    { new: true },
  ).lean();
  if (!society) {
    throw societyNotFoundError();
  }
  await recordAudit({
    actorUserId: context.userId,
    societyId: context.societyId,
    action: 'society.status_changed',
    targetType: 'society',
    targetId: context.societyId,
    reason: reason ?? null,
    metadata: { status, at: now.toISOString() },
  });
  return serializeSociety(society);
}
