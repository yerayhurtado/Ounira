/**
 * Field rules shared by forms. Each returns `null` when the value is acceptable, or
 * an issue the screen translates. The database enforces the same limits again.
 */
export type FieldIssue =
  | { kind: 'required' }
  | { kind: 'invalidEmail' }
  | { kind: 'tooShort'; min: number }
  | { kind: 'tooLong'; max: number };

export const displayNameMaxLength = 80;
export const passwordMinLength = 8;
/** bcrypt, which hashes the password on the server, ignores anything past 72 bytes. */
export const passwordMaxLength = 72;
const emailMaxLength = 254;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateDisplayName(value: string): FieldIssue | null {
  const trimmed = value.trim();
  if (trimmed === '') {
    return { kind: 'required' };
  }
  if (trimmed.length > displayNameMaxLength) {
    return { kind: 'tooLong', max: displayNameMaxLength };
  }
  return null;
}

export function validateEmail(value: string): FieldIssue | null {
  const trimmed = value.trim();
  if (trimmed === '') {
    return { kind: 'required' };
  }
  if (trimmed.length > emailMaxLength || !emailPattern.test(trimmed)) {
    return { kind: 'invalidEmail' };
  }
  return null;
}

/** For creating a password. Not trimmed: spaces are legitimate password characters. */
export function validateNewPassword(value: string): FieldIssue | null {
  if (value === '') {
    return { kind: 'required' };
  }
  if (value.length < passwordMinLength) {
    return { kind: 'tooShort', min: passwordMinLength };
  }
  if (value.length > passwordMaxLength) {
    return { kind: 'tooLong', max: passwordMaxLength };
  }
  return null;
}

/** For signing in: only presence, so older passwords are never rejected client-side. */
export function validateRequired(value: string): FieldIssue | null {
  return value === '' ? { kind: 'required' } : null;
}
