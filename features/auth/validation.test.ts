import { describe, expect, it } from 'vitest';

import { loginFormSchema, registerFormSchema } from './validation';

const validPassword = 'Kitchen' + 'Pass' + '2026';
const otherPassword = 'Dining' + 'Room' + '2026';

const validRegistration = {
  fullName: 'Ada Resident',
  email: 'ada@example.com',
  password: validPassword,
  confirmPassword: validPassword,
};

describe('login form validation', () => {
  it('accepts a valid email and password pair', () => {
    expect(
      loginFormSchema.safeParse({ email: 'ada@example.com', password: validPassword }).success,
    ).toBe(true);
  });

  it('rejects invalid emails', () => {
    const result = loginFormSchema.safeParse({ email: 'nope', password: validPassword });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['email']);
    }
  });

  it('requires a password', () => {
    const result = loginFormSchema.safeParse({ email: 'ada@example.com', password: '' });
    expect(result.success).toBe(false);
  });
});

describe('resident registration validation', () => {
  it('accepts a valid registration', () => {
    expect(registerFormSchema.safeParse(validRegistration).success).toBe(true);
  });

  it('rejects weak passwords', () => {
    const short = registerFormSchema.safeParse({
      ...validRegistration,
      password: 'short1',
      confirmPassword: 'short1',
    });
    expect(short.success).toBe(false);

    const noNumber = registerFormSchema.safeParse({
      ...validRegistration,
      password: 'onlyletters',
      confirmPassword: 'onlyletters',
    });
    expect(noNumber.success).toBe(false);
  });

  it('requires matching passwords', () => {
    const result = registerFormSchema.safeParse({
      ...validRegistration,
      confirmPassword: otherPassword,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === 'confirmPassword')).toBe(true);
    }
  });

  it('does not accept a society identifier during public registration', () => {
    const result = registerFormSchema.safeParse({
      ...validRegistration,
      societyId: '0123456789abcdef01234567',
    });
    // Zod strips unknown keys by default; the value must not reach the API client.
    expect(result.success).toBe(true);
    if (result.success) {
      expect('societyId' in result.data).toBe(false);
    }
  });
});
