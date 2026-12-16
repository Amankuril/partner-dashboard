import { useCallback, useRef } from 'react';

/**
 * For loads whose filters change while a request is on its way: `const current = latest()` before the request, then
 * `if (current())` before using the answer, so a slow old answer never replaces a newer one.
 */
export function useLatest() {
  const n = useRef(0);
  return useCallback(() => {
    n.current += 1;
    const mine = n.current;
    return () => mine === n.current;
  }, []);
}
