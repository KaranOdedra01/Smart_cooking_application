import { create } from 'zustand';

import type { InvitationLink } from './invite-link';

/**
 * In-memory hand-off for an invitation that must survive the sign-in flow.
 *
 * This is deliberately a plain Zustand store with no persistence: the raw
 * token lives only for the lifetime of the app process and is cleared as soon
 * as the invitation is accepted or dismissed. It is never written to
 * AsyncStorage, SecureStore or any other durable storage.
 */
interface PendingInvitationState {
  link: InvitationLink | null;
  setLink: (link: InvitationLink) => void;
  clear: () => void;
}

export const usePendingInvitation = create<PendingInvitationState>((set) => ({
  link: null,
  setLink: (link) => set({ link }),
  clear: () => set({ link: null }),
}));

export function getPendingInvitation(): InvitationLink | null {
  return usePendingInvitation.getState().link;
}
