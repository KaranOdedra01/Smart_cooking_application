import { z } from 'zod';

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../auth/password';

const deviceInfoSchema = z
  .object({
    platform: z.enum(['android', 'ios', 'web', 'unknown']).optional(),
    appVersion: z.string().trim().min(1).max(40).optional(),
    deviceName: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

const emailSchema = z.string().trim().min(3).max(254).email('Enter a valid email address');

const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)
  .regex(/[A-Za-z]/, 'Password must include at least one letter')
  .regex(/[0-9]/, 'Password must include at least one number');

const societyIdSchema = z
  .string()
  .regex(/^[a-f0-9]{24}$/i, 'Society ID must be a 24 character hex identifier');

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120, 'Full name must be at most 120 characters'),
    email: emailSchema,
    password: passwordSchema,
    societyId: societyIdSchema.optional(),
    deviceInfo: deviceInfoSchema.optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required').max(PASSWORD_MAX_LENGTH),
    deviceInfo: deviceInfoSchema.optional(),
  })
  .strict();

export const refreshSchema = z
  .object({
    refreshToken: z
      .string()
      .min(32, 'Refresh token is required')
      .max(300, 'Refresh token is invalid'),
    deviceInfo: deviceInfoSchema.optional(),
  })
  .strict();

export const emptyBodySchema = z.object({}).strict();

export type RegisterRequest = z.infer<typeof registerSchema>;
export type LoginRequest = z.infer<typeof loginSchema>;
export type RefreshRequest = z.infer<typeof refreshSchema>;
