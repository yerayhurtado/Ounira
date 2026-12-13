/**
 * Invitation codes are 12 characters from Crockford's base32 alphabet, shown as
 * XXXX-XXXX-XXXX. The database normalizes and checks them again; this only keeps
 * the field tidy while someone types and avoids sending obviously incomplete codes.
 */
export const invitationCodeLength = 12;

const groupSize = 4;
/** Length of a complete code as displayed, dashes included. */
export const formattedInvitationCodeLength =
  invitationCodeLength + invitationCodeLength / groupSize - 1;

const lookalikes: Record<string, string> = { O: '0', I: '1', L: '1' };

/** Upper case, no separators, and the letters the alphabet omits mapped to the digits they resemble. */
export function normalizeInvitationCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/[OIL]/g, (letter) => lookalikes[letter] ?? letter)
    .slice(0, invitationCodeLength);
}

/** Groups of four separated by dashes, for whatever has been typed so far. */
export function formatInvitationCode(input: string): string {
  return (
    normalizeInvitationCode(input)
      .match(/.{1,4}/g)
      ?.join('-') ?? ''
  );
}

export function isCompleteInvitationCode(input: string): boolean {
  return /^[0-9A-HJKMNP-TV-Z]{12}$/.test(normalizeInvitationCode(input));
}
