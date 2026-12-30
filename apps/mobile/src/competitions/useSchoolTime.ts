import { useEffect, useReducer } from 'react';
import { AppState } from 'react-native';
import { useApp } from '../runtime';
import { nextBoundary } from '@dut/content/src/notices/editions';

// The day alone cannot represent a timed opening or cutoff. Wake at that instant and on resume.
export function useSchoolTime(watch = true) {
  const { clock, today } = useApp();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!watch) return;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      clearTimeout(timer);
      const now = clock.now();
      const remaining = nextBoundary(now) - now;
      // The app's day changes at Beijing midnight. Only set the sub-day timer on the last day.
      if (remaining > 0 && remaining <= 86400000) {
        timer = setTimeout(() => {
          refresh();
          schedule();
        }, remaining + 10);
      }
    }
    schedule();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
        schedule();
      }
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [clock, today, watch]);
  return clock.now();
}
