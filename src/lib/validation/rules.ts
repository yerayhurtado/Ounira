/**
 * Field rules shared by forms. Each returns `null` when the value is acceptable, or
 * an issue the screen translates. The database enforces the same limits again.
 */
export type FieldIssue =
  | { kind: 'required' }
  | { kind: 'invalidEmail' }
  | { kind: 'invalidCode'; length: number }
  | { kind: 'tooShort'; min: number }
  | { kind: 'tooLong'; max: number };

export const displayNameMaxLength = 80;
export const familyNameMaxLength = 80;
export const eventTitleMaxLength = 120;
export const eventLocationMaxLength = 160;
export const eventDescriptionMaxLength = 2000;
export const passwordMinLength = 8;
/** bcrypt, which hashes the password on the server, ignores anything past 72 bytes. */
export const passwordMaxLength = 72;
const emailMaxLength = 254;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateName(value: string, max: number): FieldIssue | null {
  const trimmed = value.trim();
  if (trimmed === '') {
    return { kind: 'required' };
  }
  if (trimmed.length > max) {
    return { kind: 'tooLong', max };
  }
  return null;
}

export function validateDisplayName(value: string): FieldIssue | null {
  return validateName(value, displayNameMaxLength);
}

export function validateFamilyName(value: string): FieldIssue | null {
  return validateName(value, familyNameMaxLength);
}

export function validateEventTitle(value: string): FieldIssue | null {
  return validateName(value, eventTitleMaxLength);
}

/** For text a person may leave empty: only its length can be wrong. */
export function validateOptionalText(value: string, max: number): FieldIssue | null {
  return value.trim().length > max ? { kind: 'tooLong', max } : null;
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

/** Length of the one-time code sent by email. Must match `otp_length` in the auth settings. */
export const emailCodeLength = 6;

export function validateEmailCode(value: string): FieldIssue | null {
  if (value === '') {
    return { kind: 'required' };
  }
  return new RegExp(`^\\d{${emailCodeLength}}$`).test(value)
    ? null
    : { kind: 'invalidCode', length: emailCodeLength };
}
