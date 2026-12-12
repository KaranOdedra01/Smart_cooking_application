import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/i, 'Must be a 24 character hex identifier');

const emailSchema = z.string().trim().min(3).max(254).email('Enter a valid email address');

const nullableText = (max: number) => z.string().trim().max(max).nullable().optional();

export const householdIdParamSchema = objectIdSchema;

export const createHouseholdSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    unitLabel: nullableText(60),
    addressLine: nullableText(240),
  })
  .strict();

export const updateHouseholdSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    unitLabel: nullableText(60),
    addressLine: nullableText(240),
  })
  .strict()
  .refine(
    (value) =>
      value.name !== undefined || value.unitLabel !== undefined || value.addressLine !== undefined,
    { message: 'Provide at least one field to update' },
  );

export const archiveHouseholdSchema = z
  .object({ reason: z.string().trim().max(500).optional() })
  .strict()
  .default({});

export const addHouseholdMemberSchema = z.object({ email: emailSchema }).strict();

export const updateHouseholdMemberSchema = z
  .object({
    role: z.enum(['owner', 'member']),
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

export const removeHouseholdMemberSchema = z
  .object({ reason: z.string().trim().max(500).optional() })
  .strict()
  .default({});

export type CreateHouseholdRequest = z.infer<typeof createHouseholdSchema>;
export type UpdateHouseholdRequest = z.infer<typeof updateHouseholdSchema>;
export type ArchiveHouseholdRequest = z.infer<typeof archiveHouseholdSchema>;
export type AddHouseholdMemberRequest = z.infer<typeof addHouseholdMemberSchema>;
export type UpdateHouseholdMemberRequest = z.infer<typeof updateHouseholdMemberSchema>;
export type RemoveHouseholdMemberRequest = z.infer<typeof removeHouseholdMemberSchema>;
