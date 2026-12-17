'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Ensures loading indicators remain visible for at least `minDurationMs`
 * once triggered, preventing abrupt sub-50ms flashes on fast API responses.
 */
export function useMinimumLoading(isLoading: boolean, minDurationMs = 600): boolean {
  const [isHolding, setIsHolding] = useState<boolean>(isLoading);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    if (isLoading) {
      if (startedAtRef.current === null) {
        startedAtRef.current = Date.now();
      }
      void Promise.resolve().then(() => {
        if (!cancelled) {
          setIsHolding(true);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    const startedAt = startedAtRef.current;
    if (startedAt === null) {
      void Promise.resolve().then(() => {
        if (!cancelled) {
          setIsHolding(false);
        }
      });
      return () => {
        cancelled = true;
      };
    }

    const elapsed = Date.now() - startedAt;
    const remaining = Math.max(0, minDurationMs - elapsed);

    const timer = setTimeout(() => {
      if (!cancelled) {
        startedAtRef.current = null;
        setIsHolding(false);
      }
    }, remaining);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isLoading, minDurationMs]);

  return isLoading || isHolding;
}
