import { useEffect, useRef } from 'react';

import { useActiveSociety, useSelectActiveSociety, useSocieties } from './queries';
import { decideAutoSelection } from './selection';

/**
 * Loads the caller's societies and active selection, and auto-selects the only
 * eligible society when the user belongs to exactly one. A failed auto-selection
 * is not retried automatically, so it cannot loop.
 */
export function useSocietySelection() {
  const societiesQuery = useSocieties();
  const activeQuery = useActiveSociety();
  const selectMutation = useSelectActiveSociety();
  const attemptedRef = useRef<string | null>(null);

  const societies = societiesQuery.data?.societies ?? [];
  const active = activeQuery.data?.activeSociety ?? null;
  const decision = decideAutoSelection(societies, active);
  const autoTarget = decision.reason === 'single-society' ? decision.societyId : null;

  const { mutate } = selectMutation;
  useEffect(() => {
    if (!autoTarget || attemptedRef.current === autoTarget || selectMutation.isPending) {
      return;
    }
    attemptedRef.current = autoTarget;
    mutate(autoTarget);
  }, [autoTarget, mutate, selectMutation.isPending]);

  return {
    societies,
    active,
    decision,
    autoSelecting: Boolean(autoTarget) && selectMutation.isPending,
    isLoading: societiesQuery.isPending || activeQuery.isPending,
    isError: societiesQuery.isError || activeQuery.isError,
    error: societiesQuery.error ?? activeQuery.error,
    selectMutation,
    refetch: async () => {
      await Promise.all([societiesQuery.refetch(), activeQuery.refetch()]);
    },
  };
}
