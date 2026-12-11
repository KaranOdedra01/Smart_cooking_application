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

export const membershipStatusSchema = z.enum(['active', 'pending', 'suspended']);
export type MembershipStatus = z.infer<typeof membershipStatusSchema>;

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
