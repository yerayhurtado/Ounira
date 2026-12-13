import {
  validateDisplayName,
  validateEmail,
  validateEmailCode,
  validateFamilyName,
  validateNewPassword,
  validateRequired,
} from './rules';

describe('validateDisplayName', () => {
  it('accepts a normal name', () => {
    expect(validateDisplayName('Marta Vila')).toBeNull();
  });

  it('treats whitespace as empty', () => {
    expect(validateDisplayName('   ')).toEqual({ kind: 'required' });
  });

  it('measures the length after trimming', () => {
    expect(validateDisplayName(` ${'a'.repeat(80)} `)).toBeNull();
    expect(validateDisplayName('a'.repeat(81))).toEqual({ kind: 'tooLong', max: 80 });
  });
});

describe('validateFamilyName', () => {
  it('accepts a normal name and rejects blank or overlong ones', () => {
    expect(validateFamilyName('Casa')).toBeNull();
    expect(validateFamilyName('  ')).toEqual({ kind: 'required' });
    expect(validateFamilyName('a'.repeat(81))).toEqual({ kind: 'tooLong', max: 80 });
  });
});

describe('validateEmail', () => {
  it.each(['marta@example.com', ' marta.vila+familia@example.co.uk '])('accepts %p', (email) => {
    expect(validateEmail(email)).toBeNull();
  });

  it.each(['marta', 'marta@', '@example.com', 'marta@example', 'marta vila@example.com'])(
    'rejects %p',
    (email) => {
      expect(validateEmail(email)).toEqual({ kind: 'invalidEmail' });
    },
  );

  it('reports an empty value as required', () => {
    expect(validateEmail('  ')).toEqual({ kind: 'required' });
  });
});

describe('validateNewPassword', () => {
  it('requires at least 8 characters', () => {
    expect(validateNewPassword('1234567')).toEqual({ kind: 'tooShort', min: 8 });
    expect(validateNewPassword('12345678')).toBeNull();
  });

  it('does not trim, because spaces can be part of a password', () => {
    expect(validateNewPassword('        ')).toBeNull();
  });

  it('rejects passwords longer than the server can hash', () => {
    expect(validateNewPassword('a'.repeat(73))).toEqual({ kind: 'tooLong', max: 72 });
  });

  it('reports an empty value as required', () => {
    expect(validateNewPassword('')).toEqual({ kind: 'required' });
  });
});

describe('validateRequired', () => {
  it('only checks presence', () => {
    expect(validateRequired('')).toEqual({ kind: 'required' });
    expect(validateRequired('x')).toBeNull();
  });
});

describe('validateEmailCode', () => {
  it('accepts exactly six digits', () => {
    expect(validateEmailCode('048213')).toBeNull();
  });

  it.each(['12345', '1234567', '12a456', '12 456'])('rejects %p', (code) => {
    expect(validateEmailCode(code)).toEqual({ kind: 'invalidCode', length: 6 });
  });

  it('reports an empty value as required', () => {
    expect(validateEmailCode('')).toEqual({ kind: 'required' });
  });
});
