import { loadEnvironment } from '../config/env';
import { connectToDatabase, disconnectFromDatabase } from '../db/connection';
import { hashPassword, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../auth/password';
import { normalizeEmail } from '../auth/normalize';
import { createLogger } from '../lib/logger';
import { Society, SocietyMembership, User } from '../models';

function fail(message: string): never {
  console.error(`[smartcook-api] ${message}`);
  process.exit(1);
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8').trim();
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function validatePassword(password: string): void {
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
    fail(`Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`);
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    fail('Password must include at least one letter and one number');
  }
}

async function main(): Promise<void> {
  const environment = loadEnvironment();
  const logger = createLogger(environment.LOG_LEVEL);

  const email = process.env.ADMIN_EMAIL?.trim();
  const fullName = process.env.ADMIN_FULL_NAME?.trim();
  const societyId = process.env.ADMIN_SOCIETY_ID?.trim();
  const societyName = process.env.ADMIN_SOCIETY_NAME?.trim();

  if (!email || !fullName) {
    fail('ADMIN_EMAIL and ADMIN_FULL_NAME are required');
  }
  if (!societyId && !societyName) {
    fail('Provide ADMIN_SOCIETY_ID or ADMIN_SOCIETY_NAME');
  }

  const password = process.argv.includes('--password-stdin')
    ? await readStdin()
    : process.env.ADMIN_PASSWORD?.trim();

  if (!password) {
    fail('Provide a password through stdin (--password-stdin) or ADMIN_PASSWORD');
  }
  validatePassword(password);

  await connectToDatabase(environment.MONGODB_URI, logger);

  try {
    let society;
    if (societyId) {
      society = await Society.findById(societyId);
      if (!society) {
        fail('Society not found for ADMIN_SOCIETY_ID');
      }
    } else {
      const slug = slugify(societyName!);
      society = await Society.findOneAndUpdate(
        { slug },
        { $setOnInsert: { name: societyName, slug, status: 'active' } },
        { new: true, upsert: true },
      );
    }

    const normalizedEmail = normalizeEmail(email);
    const existing = await User.findOne({ normalizedEmail });
    if (existing) {
      fail('A user with this email already exists; refusing to overwrite an existing account');
    }

    const passwordHash = await hashPassword(password);
    const user = await User.create({
      fullName,
      email,
      normalizedEmail,
      passwordHash,
      status: 'active',
    });

    await SocietyMembership.create({
      userId: user._id,
      societyId: society!._id,
      role: 'admin',
      status: 'active',
    });

    logger.info(
      {
        userId: String(user._id),
        societyId: String(society!._id),
        role: 'admin',
      },
      'admin account provisioned',
    );
    console.log(
      `Admin account ${email} provisioned for society ${String(society!._id)}. ` +
        'Store the password securely and remove ADMIN_PASSWORD from the environment.',
    );
  } finally {
    await disconnectFromDatabase();
  }
}

void main().catch((error: unknown) => {
  console.error('[smartcook-api] admin provisioning failed');
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
