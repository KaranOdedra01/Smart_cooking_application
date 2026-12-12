import { describe, expect, it } from 'vitest';

import {
  INVITE_SCHEME,
  buildInviteLink,
  isValidInvitationToken,
  isValidObjectId,
  maskToken,
  parseInviteLink,
  parseInviteParams,
  type InvitationLink,
} from './invite-link';

const SOCIETY_ID = '0123456789abcdef01234567';
const INVITATION_ID = '89abcdef0123456789abcdef';
const TOKEN = 'invitation-token-value-1234567890';

const link: InvitationLink = {
  societyId: SOCIETY_ID,
  invitationId: INVITATION_ID,
  token: TOKEN,
};

describe('invitation link creation', () => {
  it('builds a custom-scheme link carrying exactly the three accept values', () => {
    const built = buildInviteLink(link);
    expect(built).toBe(
      `${INVITE_SCHEME}://society/join?societyId=${SOCIETY_ID}&invitationId=${INVITATION_ID}&token=${TOKEN}`,
    );
  });

  it('uses a caller-provided scheme', () => {
    expect(buildInviteLink(link, 'smartcook')).toContain('smartcook://society/join?');
    expect(buildInviteLink(link, 'other')).toContain('other://society/join?');
  });

  it('encodes values so reserved characters survive a round trip', () => {
    const tricky = { ...link, token: 'a b+c&d=e/f?g-0123456789' };
    expect(parseInviteLink(buildInviteLink(tricky))).toEqual(tricky);
  });
});

describe('invitation link parsing', () => {
  it('round-trips a built link', () => {
    expect(parseInviteLink(buildInviteLink(link))).toEqual(link);
  });

  it('returns null for a missing token', () => {
    const url = `${INVITE_SCHEME}://society/join?societyId=${SOCIETY_ID}&invitationId=${INVITATION_ID}`;
    expect(parseInviteLink(url)).toBeNull();
  });

  it('returns null for a malformed or too-short token', () => {
    const url = `${INVITE_SCHEME}://society/join?societyId=${SOCIETY_ID}&invitationId=${INVITATION_ID}&token=short`;
    expect(parseInviteLink(url)).toBeNull();
  });

  it('returns null for malformed identifiers', () => {
    const url = `${INVITE_SCHEME}://society/join?societyId=not-an-id&invitationId=${INVITATION_ID}&token=${TOKEN}`;
    expect(parseInviteLink(url)).toBeNull();
  });

  it('rejects a different scheme or path', () => {
    expect(parseInviteLink(`https://society/join?societyId=${SOCIETY_ID}`)).toBeNull();
    expect(
      parseInviteLink(
        `${INVITE_SCHEME}://society/other?societyId=${SOCIETY_ID}&invitationId=${INVITATION_ID}&token=${TOKEN}`,
      ),
    ).toBeNull();
    expect(parseInviteLink('not a link')).toBeNull();
  });

  it('returns null instead of throwing on malformed percent-encoding', () => {
    expect(
      parseInviteLink(
        `${INVITE_SCHEME}://society/join?societyId=${SOCIETY_ID}&invitationId=${INVITATION_ID}&token=%E0%A4%A`,
      ),
    ).toBeNull();
    expect(parseInviteLink(`${INVITE_SCHEME}://society/join?%E0%A4%A=x`)).toBeNull();
    expect(parseInviteLink(`${INVITE_SCHEME}://society/join?token=%`)).toBeNull();
  });

  it('parses router parameters, including array-valued params', () => {
    expect(
      parseInviteParams({ societyId: SOCIETY_ID, invitationId: INVITATION_ID, token: TOKEN }),
    ).toEqual(link);
    expect(
      parseInviteParams({ societyId: [SOCIETY_ID], invitationId: [INVITATION_ID], token: [TOKEN] }),
    ).toEqual(link);
    expect(parseInviteParams({ societyId: SOCIETY_ID })).toBeNull();
  });
});

describe('token and identifier validation', () => {
  it('accepts tokens within the server bounds and rejects others', () => {
    expect(isValidInvitationToken(TOKEN)).toBe(true);
    expect(isValidInvitationToken('x'.repeat(19))).toBe(false);
    expect(isValidInvitationToken('x'.repeat(201))).toBe(false);
    expect(isValidInvitationToken('')).toBe(false);
    expect(isValidInvitationToken(undefined)).toBe(false);
  });

  it('accepts only 24-character hex object ids', () => {
    expect(isValidObjectId(SOCIETY_ID)).toBe(true);
    expect(isValidObjectId('xyz')).toBe(false);
    expect(isValidObjectId(null)).toBe(false);
  });

  it('masks tokens for display without revealing the middle', () => {
    const masked = maskToken(TOKEN);
    expect(masked).toContain('••••');
    expect(masked.startsWith(TOKEN.slice(0, 4))).toBe(true);
    expect(masked.endsWith(TOKEN.slice(-4))).toBe(true);
    expect(masked).not.toContain(TOKEN);
  });
});
