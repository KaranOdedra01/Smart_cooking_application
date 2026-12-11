import argon2 from 'argon2';

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
  hashLength: 32,
} as const;

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  try {
    return await argon2.verify(passwordHash, password);
  } catch {
    return false;
  }
}

let dummyHashPromise: Promise<string> | null = null;

function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashPassword('invalid-account-password-placeholder');
  return dummyHashPromise;
}

/**
 * Performs a verification against a throwaway hash so that a missing account
 * takes roughly the same amount of time as a wrong password.
 */
export async function burnPasswordVerification(password: string): Promise<void> {
  const dummyHash = await getDummyHash();
  await verifyPassword(password, dummyHash);
}
