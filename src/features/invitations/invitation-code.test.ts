import {
  formatInvitationCode,
  isCompleteInvitationCode,
  normalizeInvitationCode,
} from './invitation-code';

describe('invitation codes', () => {
  it('ignores case, dashes and spaces', () => {
    expect(normalizeInvitationCode(' 7k3m-9qx2 h4tz ')).toBe('7K3M9QX2H4TZ');
  });

  it('maps the letters the alphabet leaves out to the digits they resemble', () => {
    expect(normalizeInvitationCode('OIL0-oil1')).toBe('01100111');
  });

  it('never keeps more than twelve characters', () => {
    expect(normalizeInvitationCode('ABCD-EFGH-JKMN-PQRS')).toBe('ABCDEFGHJKMN');
  });

  it('groups what has been typed so far in fours', () => {
    expect(formatInvitationCode('')).toBe('');
    expect(formatInvitationCode('7k3')).toBe('7K3');
    expect(formatInvitationCode('7k3m9')).toBe('7K3M-9');
    expect(formatInvitationCode('7k3m9qx2h4tz')).toBe('7K3M-9QX2-H4TZ');
  });

  it('is stable when applied to its own output', () => {
    const formatted = formatInvitationCode('7k3m9qx2h4tz');
    expect(formatInvitationCode(formatted)).toBe(formatted);
  });

  it('recognizes a complete code and rejects short or impossible ones', () => {
    expect(isCompleteInvitationCode('7K3M-9QX2-H4TZ')).toBe(true);
    expect(isCompleteInvitationCode('7K3M-9QX2-H4T')).toBe(false);
    // U is not part of the alphabet and resembles no digit.
    expect(isCompleteInvitationCode('UUUU-UUUU-UUUU')).toBe(false);
  });
});
