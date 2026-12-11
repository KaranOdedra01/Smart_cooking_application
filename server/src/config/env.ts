import 'dotenv/config';

import { z } from 'zod';

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
export const NODE_ENVIRONMENTS = ['development', 'test', 'production'] as const;

const mongoUriSchema = z
  .string({ error: 'MONGODB_URI is required' })
  .trim()
  .min(1, 'MONGODB_URI is required')
  .refine(
    (value) => value.startsWith('mongodb://') || value.startsWith('mongodb+srv://'),
    'MONGODB_URI must start with mongodb:// or mongodb+srv://',
  );

const secretSchema = (name: string) =>
  z
    .string({ error: `${name} is required` })
    .min(32, `${name} must be at least 32 characters`)
    .refine((value) => value.trim() === value, `${name} must not have surrounding whitespace`);

export const environmentSchema = z
  .object({
    NODE_ENV: z.enum(NODE_ENVIRONMENTS).default('development'),
    PORT: z.coerce
      .number()
      .int('PORT must be an integer')
      .min(1, 'PORT must be at least 1')
      .max(65535, 'PORT must be at most 65535')
      .default(4001),
    MONGODB_URI: mongoUriSchema,
    CORS_ORIGINS: z
      .string()
      .default('*')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      )
      .refine((origins) => origins.length > 0, 'CORS_ORIGINS must contain at least one origin'),
    LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
    AUTH_ACCESS_TOKEN_SECRET: secretSchema('AUTH_ACCESS_TOKEN_SECRET'),
    AUTH_REFRESH_TOKEN_PEPPER: secretSchema('AUTH_REFRESH_TOKEN_PEPPER'),
    AUTH_JWT_ISSUER: z.string().trim().min(1).default('smartcook-api'),
    AUTH_JWT_AUDIENCE: z.string().trim().min(1).default('smartcook-mobile'),
    AUTH_ACCESS_TOKEN_TTL_SECONDS: z.coerce
      .number()
      .int('AUTH_ACCESS_TOKEN_TTL_SECONDS must be an integer')
      .min(60, 'AUTH_ACCESS_TOKEN_TTL_SECONDS must be at least 60')
      .max(3600, 'AUTH_ACCESS_TOKEN_TTL_SECONDS must be at most 3600')
      .default(900),
    AUTH_REFRESH_TOKEN_TTL_SECONDS: z.coerce
      .number()
      .int('AUTH_REFRESH_TOKEN_TTL_SECONDS must be an integer')
      .min(3600, 'AUTH_REFRESH_TOKEN_TTL_SECONDS must be at least 3600')
      .max(7_776_000, 'AUTH_REFRESH_TOKEN_TTL_SECONDS must be at most 90 days')
      .default(2_592_000),
    AUTH_RATE_LIMIT_WINDOW_SECONDS: z.coerce
      .number()
      .int('AUTH_RATE_LIMIT_WINDOW_SECONDS must be an integer')
      .min(1, 'AUTH_RATE_LIMIT_WINDOW_SECONDS must be at least 1')
      .max(86_400, 'AUTH_RATE_LIMIT_WINDOW_SECONDS must be at most 86400')
      .default(60),
    AUTH_LOGIN_RATE_LIMIT_MAX: z.coerce
      .number()
      .int('AUTH_LOGIN_RATE_LIMIT_MAX must be an integer')
      .min(1, 'AUTH_LOGIN_RATE_LIMIT_MAX must be at least 1')
      .max(10_000, 'AUTH_LOGIN_RATE_LIMIT_MAX must be at most 10000')
      .default(10),
    AUTH_REGISTER_RATE_LIMIT_MAX: z.coerce
      .number()
      .int('AUTH_REGISTER_RATE_LIMIT_MAX must be an integer')
      .min(1, 'AUTH_REGISTER_RATE_LIMIT_MAX must be at least 1')
      .max(10_000, 'AUTH_REGISTER_RATE_LIMIT_MAX must be at most 10000')
      .default(5),
    /**
     * One-time bootstrap secret. When unset the bootstrap endpoint is disabled.
     * It guards creation of the very first society and its initial administrator;
     * once a bootstrap record exists the token can no longer create anything.
     */
    SOCIETY_BOOTSTRAP_TOKEN: z
      .string()
      .min(32, 'SOCIETY_BOOTSTRAP_TOKEN must be at least 32 characters')
      .refine((value) => value.trim() === value, 'SOCIETY_BOOTSTRAP_TOKEN must not have whitespace')
      .optional(),
    INVITATION_TTL_SECONDS: z.coerce
      .number()
      .int('INVITATION_TTL_SECONDS must be an integer')
      .min(3_600, 'INVITATION_TTL_SECONDS must be at least 1 hour')
      .max(2_592_000, 'INVITATION_TTL_SECONDS must be at most 30 days')
      .default(604_800),
    SOCIETY_RATE_LIMIT_WINDOW_SECONDS: z.coerce
      .number()
      .int('SOCIETY_RATE_LIMIT_WINDOW_SECONDS must be an integer')
      .min(1, 'SOCIETY_RATE_LIMIT_WINDOW_SECONDS must be at least 1')
      .max(86_400, 'SOCIETY_RATE_LIMIT_WINDOW_SECONDS must be at most 86400')
      .default(60),
    SOCIETY_INVITE_RATE_LIMIT_MAX: z.coerce
      .number()
      .int('SOCIETY_INVITE_RATE_LIMIT_MAX must be an integer')
      .min(1, 'SOCIETY_INVITE_RATE_LIMIT_MAX must be at least 1')
      .max(10_000, 'SOCIETY_INVITE_RATE_LIMIT_MAX must be at most 10000')
      .default(20),
  })
  .superRefine((value, context) => {
    if (value.AUTH_ACCESS_TOKEN_SECRET === value.AUTH_REFRESH_TOKEN_PEPPER) {
      context.addIssue({
        code: 'custom',
        path: ['AUTH_REFRESH_TOKEN_PEPPER'],
        message: 'AUTH_REFRESH_TOKEN_PEPPER must differ from AUTH_ACCESS_TOKEN_SECRET',
      });
    }

    if (
      value.NODE_ENV === 'production' &&
      /(replace-with|changeme|example|test-only|verify-)/i.test(
        `${value.AUTH_ACCESS_TOKEN_SECRET} ${value.AUTH_REFRESH_TOKEN_PEPPER}`,
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['AUTH_ACCESS_TOKEN_SECRET'],
        message: 'Authentication secrets must not use placeholder values in production',
      });
    }

    if (
      value.NODE_ENV === 'production' &&
      /(localhost|127\.0\.0\.1|0\.0\.0\.0)/i.test(value.MONGODB_URI)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI must not point to localhost in production',
      });
    }

    if (
      value.NODE_ENV === 'production' &&
      value.SOCIETY_BOOTSTRAP_TOKEN &&
      /(replace-with|changeme|example|test-only|verify-|bootstrap)/i.test(
        value.SOCIETY_BOOTSTRAP_TOKEN,
      )
    ) {
      context.addIssue({
        code: 'custom',
        path: ['SOCIETY_BOOTSTRAP_TOKEN'],
        message: 'SOCIETY_BOOTSTRAP_TOKEN must not use a placeholder value in production',
      });
    }
  });

export type Environment = z.infer<typeof environmentSchema>;

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : 'environment';
      return `- ${path}: ${issue.message}`;
    })
    .join('\n');
}

export function parseEnvironment(source: NodeJS.ProcessEnv = process.env): Environment {
  const result = environmentSchema.safeParse(source);

  if (!result.success) {
    throw new Error(
      `Invalid environment configuration:\n${formatIssues(result.error)}\n\n` +
        'Copy server/.env.example to server/.env and provide real values.',
    );
  }

  return result.data;
}

export function loadEnvironment(): Environment {
  return parseEnvironment(process.env);
}
