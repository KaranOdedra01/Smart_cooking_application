import { describe, expect, it } from 'vitest';

import { loginFormSchema, registerFormSchema } from './validation';

const validRegistration = {
  fullName: 'Ada Resident',
  email: 'ada@example.com',
  password: 'KitchenPass2026',
  confirmPassword: 'KitchenPass2026',
  societyId: '',
};

describe('login form validation', () => {
  it('accepts a valid email and password pair', () => {
    expect(
      loginFormSchema.safeParse({ email: 'ada@example.com', password: 'anything' }).success,
    ).toBe(true);
  });

  it('rejects invalid emails', () => {
    const result = loginFormSchema.safeParse({ email: 'nope', password: 'anything' });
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
      password: 'Short1',
      confirmPassword: 'Short1',
    });
    expect(short.success).toBe(false);

    const noNumber = registerFormSchema.safeParse({
      ...validRegistration,
      password: 'OnlyLettersNow',
      confirmPassword: 'OnlyLettersNow',
    });
    expect(noNumber.success).toBe(false);
  });

  it('requires matching passwords', () => {
    const result = registerFormSchema.safeParse({
      ...validRegistration,
      confirmPassword: 'Different123',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === 'confirmPassword')).toBe(true);
    }
  });

  it('validates the optional society identifier', () => {
    expect(registerFormSchema.safeParse({ ...validRegistration, societyId: '' }).success).toBe(
      true,
    );
    expect(
      registerFormSchema.safeParse({
        ...validRegistration,
        societyId: '0123456789abcdef01234567',
      }).success,
    ).toBe(true);
    expect(
      registerFormSchema.safeParse({ ...validRegistration, societyId: 'not-a-society' }).success,
    ).toBe(false);
  });
});
