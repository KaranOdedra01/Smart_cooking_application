import Constants from 'expo-constants';

import { INVITE_SCHEME } from './invite-link';

/**
 * Resolves the scheme configured in `app.json` (`expo.scheme`) so links always
 * use the real, configured deep-link scheme rather than an invented one.
 */
export function resolveInviteScheme(): string {
  const configured = Constants.expoConfig?.scheme;
  if (typeof configured === 'string' && configured.length > 0) {
    return configured;
  }
  if (Array.isArray(configured)) {
    const first = configured.find((value): value is string => typeof value === 'string');
    if (first) {
      return first;
    }
  }
  return INVITE_SCHEME;
}
