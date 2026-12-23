import { useEffect, useRef } from 'react';

// Re-runs `onRefresh` when the tab/window becomes active again, but only when
// `canRefresh` returns true (used to avoid wiping unsaved roster edits).
export function useFocusRefresh(onRefresh, canRefresh = () => true) {
  const refreshRef = useRef(onRefresh);
  const guardRef = useRef(canRefresh);
  refreshRef.current = onRefresh;
  guardRef.current = canRefresh;

  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'visible' && guardRef.current()) {
        refreshRef.current?.();
      }
    };
    window.addEventListener('focus', run);
    document.addEventListener('visibilitychange', run);
    return () => {
      window.removeEventListener('focus', run);
      document.removeEventListener('visibilitychange', run);
    };
  }, []);
}

export default useFocusRefresh;