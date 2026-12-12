import { z } from 'zod';

export const API_VERSION = 'v1' as const;
export const API_PREFIX = `/api/${API_VERSION}` as const;
export const SERVICE_NAME = 'smartcook-api' as const;

export const roleSchema = z.enum(['resident', 'cook', 'admin']);
export type Role = z.infer<typeof roleSchema>;

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string().optional(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

export const healthStatusSchema = z.object({
  status: z.enum(['ok', 'ready', 'not_ready']),
  service: z.literal(SERVICE_NAME),
  timestamp: z.string(),
  uptimeSeconds: z.number().nonnegative().optional(),
  checks: z.record(z.string(), z.enum(['up', 'down', 'not_checked'])).optional(),
});
export type HealthStatus = z.infer<typeof healthStatusSchema>;

export function isApiError(value: unknown): value is ApiError {
  return apiErrorSchema.safeParse(value).success;
}

export const userStatusSchema = z.enum(['active', 'suspended', 'disabled']);
export type UserStatus = z.infer<typeof userStatusSchema>;

export const membershipStatusSchema = z.enum(['active', 'pending', 'suspended', 'removed']);
export type MembershipStatus = z.infer<typeof membershipStatusSchema>;

export const societyStatusSchema = z.enum(['active', 'suspended', 'archived']);
export type SocietyStatus = z.infer<typeof societyStatusSchema>;

export const authUserSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  status: userStatusSchema,
  createdAt: z.string(),
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const membershipSummarySchema = z.object({
  id: z.string(),
  societyId: z.string(),
  role: roleSchema,
  status: membershipStatusSchema,
});
export type MembershipSummary = z.infer<typeof membershipSummarySchema>;

export const authTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  tokenType: z.literal('Bearer'),
  accessTokenExpiresAt: z.string(),
  refreshTokenExpiresAt: z.string(),
});
export type AuthTokens = z.infer<typeof authTokensSchema>;

export const authPayloadSchema = z.object({
  user: authUserSchema,
  memberships: z.array(membershipSummarySchema),
  tokens: authTokensSchema,
});
export type AuthPayload = z.infer<typeof authPayloadSchema>;

export const mePayloadSchema = z.object({
  user: authUserSchema,
  memberships: z.array(membershipSummarySchema),
});
export type MePayload = z.infer<typeof mePayloadSchema>;

export const successPayloadSchema = z.object({ success: z.literal(true) });
export type SuccessPayload = z.infer<typeof successPayloadSchema>;

export const logoutAllPayloadSchema = z.object({
  success: z.literal(true),
  revokedCount: z.number().int().nonnegative(),
});
export type LogoutAllPayload = z.infer<typeof logoutAllPayloadSchema>;

export const AUTH_ROUTES = {
  register: `${API_PREFIX}/auth/register`,
  login: `${API_PREFIX}/auth/login`,
  refresh: `${API_PREFIX}/auth/refresh`,
  logout: `${API_PREFIX}/auth/logout`,
  logoutAll: `${API_PREFIX}/auth/logout-all`,
  me: `${API_PREFIX}/auth/me`,
} as const;

export const societySchema = z.object({
  id: z.string(),
  name: z.string(),
  normalizedName: z.string(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  postalCode: z.string().nullable(),
  status: societyStatusSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Society = z.infer<typeof societySchema>;

export const societyMembershipSchema = z.object({
  id: z.string(),
  societyId: z.string(),
  userId: z.string(),
  fullName: z.string(),
  email: z.string(),
  role: roleSchema,
  status: membershipStatusSchema,
  joinedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type SocietyMembership = z.infer<typeof societyMembershipSchema>;

export const societyAccessSchema = z.object({
  society: societySchema,
  membership: societyMembershipSchema,
});
export type SocietyAccess = z.infer<typeof societyAccessSchema>;

export const societyListPayloadSchema = z.object({
  societies: z.array(societyAccessSchema),
});
export type SocietyListPayload = z.infer<typeof societyListPayloadSchema>;

export const invitationStatusSchema = z.enum(['pending', 'accepted', 'revoked', 'expired']);
export type InvitationStatus = z.infer<typeof invitationStatusSchema>;

export const invitationSchema = z.object({
  id: z.string(),
  societyId: z.string(),
  normalizedEmail: z.string(),
  intendedRole: roleSchema,
  status: invitationStatusSchema,
  expiresAt: z.string(),
  acceptedAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
  developmentToken: z.string().optional(),
});
export type Invitation = z.infer<typeof invitationSchema>;

export const invitationListPayloadSchema = z.object({
  invitations: z.array(invitationSchema),
});
export type InvitationListPayload = z.infer<typeof invitationListPayloadSchema>;

export const activeSocietySchema = z.object({
  activeSociety: societyAccessSchema.nullable(),
});
export type ActiveSociety = z.infer<typeof activeSocietySchema>;

export const SOCIETY_ROUTES = {
  list: `${API_PREFIX}/societies`,
  active: `${API_PREFIX}/societies/active`,
  detail: (societyId: string) => `${API_PREFIX}/societies/${societyId}`,
  memberships: (societyId: string) => `${API_PREFIX}/societies/${societyId}/memberships`,
  membership: (societyId: string, membershipId: string) =>
    `${API_PREFIX}/societies/${societyId}/memberships/${membershipId}`,
  invitations: (societyId: string) => `${API_PREFIX}/societies/${societyId}/invitations`,
  revokeInvitation: (societyId: string, invitationId: string) =>
    `${API_PREFIX}/societies/${societyId}/invitations/${invitationId}/revoke`,
  acceptInvitation: (societyId: string, invitationId: string) =>
    `${API_PREFIX}/societies/${societyId}/invitations/${invitationId}/accept`,
} as const;

export const householdStatusSchema = z.enum(['active', 'archived']);
export type HouseholdStatus = z.infer<typeof householdStatusSchema>;

export const householdMemberRoleSchema = z.enum(['owner', 'member']);
export type HouseholdMemberRole = z.infer<typeof householdMemberRoleSchema>;

export const householdMemberStatusSchema = z.enum(['active', 'removed']);
export type HouseholdMemberStatus = z.infer<typeof householdMemberStatusSchema>;

export const householdViewerRoleSchema = z.enum(['admin', 'owner', 'member']);
export type HouseholdViewerRole = z.infer<typeof householdViewerRoleSchema>;

export const householdSchema = z.object({
  id: z.string(),
  societyId: z.string(),
  name: z.string(),
  unitLabel: z.string().nullable(),
  addressLine: z.string().nullable(),
  status: householdStatusSchema,
  createdBy: z.string(),
  memberCount: z.number().int().nonnegative(),
  ownerCount: z.number().int().nonnegative(),
  viewerRole: householdViewerRoleSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  archivedAt: z.string().nullable(),
});
export type Household = z.infer<typeof householdSchema>;

export const householdMemberSchema = z.object({
  id: z.string(),
  householdId: z.string(),
  societyId: z.string(),
  userId: z.string(),
  fullName: z.string(),
  email: z.string(),
  role: householdMemberRoleSchema,
  status: householdMemberStatusSchema,
  joinedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type HouseholdMember = z.infer<typeof householdMemberSchema>;

export const householdListPayloadSchema = z.object({
  households: z.array(householdSchema),
});
export type HouseholdListPayload = z.infer<typeof householdListPayloadSchema>;

export const householdDetailPayloadSchema = z.object({
  household: householdSchema,
});
export type HouseholdDetailPayload = z.infer<typeof householdDetailPayloadSchema>;

export const householdMemberListPayloadSchema = z.object({
  members: z.array(householdMemberSchema),
});
export type HouseholdMemberListPayload = z.infer<typeof householdMemberListPayloadSchema>;

export const householdMemberPayloadSchema = z.object({
  member: householdMemberSchema,
});
export type HouseholdMemberPayload = z.infer<typeof householdMemberPayloadSchema>;

export const householdCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    unitLabel: z.string().trim().max(60).nullable().optional(),
    addressLine: z.string().trim().max(240).nullable().optional(),
  })
  .strict();
export type HouseholdCreateInput = z.infer<typeof householdCreateSchema>;

export const householdUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    unitLabel: z.string().trim().max(60).nullable().optional(),
    addressLine: z.string().trim().max(240).nullable().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.name !== undefined || value.unitLabel !== undefined || value.addressLine !== undefined,
    { message: 'Provide at least one field to update' },
  );
export type HouseholdUpdateInput = z.infer<typeof householdUpdateSchema>;

export const householdArchiveSchema = z
  .object({ reason: z.string().trim().max(500).optional() })
  .strict();
export type HouseholdArchiveInput = z.infer<typeof householdArchiveSchema>;

export const householdMemberAddSchema = z
  .object({ email: z.string().trim().min(3).max(254).email('Enter a valid email address') })
  .strict();
export type HouseholdMemberAddInput = z.infer<typeof householdMemberAddSchema>;

export const householdMemberUpdateSchema = z
  .object({
    role: householdMemberRoleSchema,
    reason: z.string().trim().max(500).optional(),
  })
  .strict();
export type HouseholdMemberUpdateInput = z.infer<typeof householdMemberUpdateSchema>;

export const householdMemberRemoveSchema = z
  .object({ reason: z.string().trim().max(500).optional() })
  .strict();
export type HouseholdMemberRemoveInput = z.infer<typeof householdMemberRemoveSchema>;

export const HOUSEHOLD_ROUTES = {
  list: (societyId: string) => `${API_PREFIX}/societies/${societyId}/households`,
  create: (societyId: string) => `${API_PREFIX}/societies/${societyId}/households`,
  detail: (societyId: string, householdId: string) =>
    `${API_PREFIX}/societies/${societyId}/households/${householdId}`,
  archive: (societyId: string, householdId: string) =>
    `${API_PREFIX}/societies/${societyId}/households/${householdId}/archive`,
  members: (societyId: string, householdId: string) =>
    `${API_PREFIX}/societies/${societyId}/households/${householdId}/members`,
  member: (societyId: string, householdId: string, membershipId: string) =>
    `${API_PREFIX}/societies/${societyId}/households/${householdId}/members/${membershipId}`,
} as const;
