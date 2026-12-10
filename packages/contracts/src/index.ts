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
