/**
 * Invitation link utilities.
 *
 * The accept endpoint requires a society id, an invitation id and the raw
 * invitation token, so a link carries exactly those three values and nothing
 * else. Nothing here persists a token: callers hold it only in memory for as
 * long as it is needed to accept the invitation.
 *
 * The scheme mirrors `expo.scheme` in `app.json`; components resolve the live
 * configured scheme at runtime and pass it in, while the default keeps these
 * helpers usable (and testable) on their own.
 */
export const INVITE_SCHEME = 'smartcook';
export const INVITE_PATH = 'society/join';

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;
const TOKEN_MIN_LENGTH = 20;
const TOKEN_MAX_LENGTH = 200;

export interface InvitationLink {
  societyId: string;
  invitationId: string;
  token: string;
}

export function isValidInvitationToken(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  return trimmed.length >= TOKEN_MIN_LENGTH && trimmed.length <= TOKEN_MAX_LENGTH;
}

export function isValidObjectId(value: unknown): value is string {
  return typeof value === 'string' && OBJECT_ID_PATTERN.test(value.trim());
}

function normalize(input: {
  societyId?: string | null;
  invitationId?: string | null;
  token?: string | null;
}): InvitationLink | null {
  const societyId = input.societyId?.trim();
  const invitationId = input.invitationId?.trim();
  const token = input.token?.trim();

  if (!isValidObjectId(societyId) || !isValidObjectId(invitationId)) {
    return null;
  }
  if (!isValidInvitationToken(token)) {
    return null;
  }

  return { societyId, invitationId, token };
}

export function buildInviteLink(link: InvitationLink, scheme: string = INVITE_SCHEME): string {
  const query = [
    `societyId=${encodeURIComponent(link.societyId)}`,
    `invitationId=${encodeURIComponent(link.invitationId)}`,
    `token=${encodeURIComponent(link.token)}`,
  ].join('&');
  return `${scheme}://${INVITE_PATH}?${query}`;
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function parseQuery(query: string): Record<string, string> | null {
  const result: Record<string, string> = {};
  for (const pair of query.split('&')) {
    if (!pair) {
      continue;
    }
    const separator = pair.indexOf('=');
    const key = safeDecode(separator === -1 ? pair : pair.slice(0, separator));
    const rawValue = separator === -1 ? '' : pair.slice(separator + 1).replace(/\+/g, ' ');
    const value = safeDecode(rawValue);
    // Malformed percent-encoding (e.g. a stray "%") must never throw: the input
    // can come from a pasted string or an arbitrary incoming deep link.
    if (key === null || value === null) {
      return null;
    }
    result[key] = value;
  }
  return result;
}

/**
 * Parses a custom-scheme invitation link. Deliberately avoids `URL` so it
 * behaves identically on Hermes, web and Node without a polyfill.
 */
export function parseInviteLink(
  raw: string,
  scheme: string = INVITE_SCHEME,
): InvitationLink | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const value = raw.trim();
  const prefix = `${scheme}://`;
  if (!value.startsWith(prefix)) {
    return null;
  }

  const rest = value.slice(prefix.length);
  const queryIndex = rest.indexOf('?');
  if (queryIndex === -1) {
    return null;
  }

  const path = rest.slice(0, queryIndex).replace(/^\/+/, '').replace(/\/+$/, '');
  if (path !== INVITE_PATH) {
    return null;
  }

  const params = parseQuery(rest.slice(queryIndex + 1));
  if (!params) {
    return null;
  }
  return normalize({
    societyId: params.societyId ?? null,
    invitationId: params.invitationId ?? null,
    token: params.token ?? null,
  });
}

type RouteParam = string | string[] | undefined;

function pickParam(params: Record<string, RouteParam>, key: string): string | null {
  const value = params[key];
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0];
  }
  return null;
}

/**
 * Reads invitation values out of router/deep-link parameters. Expo Router
 * already decodes the query string, so no URL parsing is needed here.
 */
export function parseInviteParams(params: Record<string, RouteParam>): InvitationLink | null {
  return normalize({
    societyId: pickParam(params, 'societyId'),
    invitationId: pickParam(params, 'invitationId'),
    token: pickParam(params, 'token'),
  });
}

/** Masks a token for display so a shoulder-surfer cannot read the secret. */
export function maskToken(token: string): string {
  const trimmed = token.trim();
  if (trimmed.length <= 8) {
    return '••••••••';
  }
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}
