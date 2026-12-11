import { z } from 'zod';

import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../auth/password';

const roleSchema = z.enum(['resident', 'cook', 'admin']);
const membershipStatusSchema = z.enum(['pending', 'active', 'suspended', 'removed']);
const societyStatusSchema = z.enum(['active', 'suspended', 'archived']);

const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/i, 'Must be a 24 character hex identifier');

const emailSchema = z.string().trim().min(3).max(254).email('Enter a valid email address');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

export const bootstrapSchema = z
  .object({
    society: z
      .object({
        name: z.string().trim().min(2).max(160),
        address: optionalText(240),
        city: optionalText(120),
        state: optionalText(120),
        postalCode: optionalText(20),
      })
      .strict(),
    admin: z
      .object({
        fullName: z.string().trim().min(2).max(120),
        email: emailSchema,
        password: z
          .string()
          .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
          .max(PASSWORD_MAX_LENGTH),
      })
      .strict(),
  })
  .strict();

export const selectActiveSocietySchema = z.object({ societyId: objectIdSchema }).strict();

export const inviteMemberSchema = z
  .object({
    email: emailSchema,
    intendedRole: roleSchema,
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const acceptInvitationSchema = z
  .object({ token: z.string().trim().min(20).max(200) })
  .strict();

export const updateMembershipSchema = z
  .object({
    role: roleSchema.optional(),
    status: membershipStatusSchema.optional(),
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((value) => value.role !== undefined || value.status !== undefined, {
    message: 'Provide a role or status to update',
  });

export const removeMembershipSchema = z
  .object({ reason: z.string().trim().max(500).optional() })
  .strict();

export const listInvitationsQuerySchema = z
  .object({ status: z.enum(['pending', 'accepted', 'revoked', 'expired']).optional() })
  .strict();

export const societyStatusSchemaBody = z
  .object({ status: societyStatusSchema, reason: z.string().trim().max(500).optional() })
  .strict();

export type BootstrapRequest = z.infer<typeof bootstrapSchema>;
export type SelectActiveSocietyRequest = z.infer<typeof selectActiveSocietySchema>;
export type InviteMemberRequest = z.infer<typeof inviteMemberSchema>;
export type AcceptInvitationRequest = z.infer<typeof acceptInvitationSchema>;
export type UpdateMembershipRequest = z.infer<typeof updateMembershipSchema>;
export type RemoveMembershipRequest = z.infer<typeof removeMembershipSchema>;
export type ListInvitationsQuery = z.infer<typeof listInvitationsQuerySchema>;
export type SocietyStatusRequest = z.infer<typeof societyStatusSchemaBody>;
