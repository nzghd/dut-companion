import type { NavigationContainerRef, NavigationState } from '@react-navigation/native';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import type { Routes } from '../runtime';

// The browser only stores numeric markers. Route arguments can contain a draft,
// a search, a local document name or a private title. Keep them in RAM.
export function useBrowserBack(navigation: NavigationContainerRef<Routes>) {
  const session = useRef(0);
  const current = useRef(0);
  const entries = useRef<NavigationState[]>([]);
  const moving = useRef(false);
  useEffect(() => {
    // The downloaded, single-file edition needs its own navigation stack too.
    // pushState/replaceState below deliberately leave the current URL alone.
    if (Platform.OS !== 'web' || !/^(https?|file):$/.test(location.protocol) || window.top !== window)
      return;
    const history = window.history;
    const id = Date.now();
    session.current = id;
    current.current = 0;
    entries.current = [];
    try {
      history.replaceState({ dut: id, depth: 0 }, '');
    } catch {
      session.current = 0;
      return;
    }
    const onBack = (event: PopStateEvent) => {
      const depth = event.state?.depth;
      if (event.state?.dut !== id || !Number.isSafeInteger(depth) || depth < 0) return;
      if (moving.current) {
        moving.current = false;
        // A rapid tap can open another page while a browser pop is pending.
        if (depth < current.current)
          for (let i = depth + 1; i <= current.current; i++)
            history.pushState({ dut: id, depth: i }, '');
        else if (depth > current.current) {
          moving.current = true;
          history.go(current.current - depth);
        }
        return;
      }
      if (!navigation.isReady() || depth === current.current) return;
      const target = entries.current[depth];
      if (!target) return;
      current.current = depth;
      navigation.resetRoot(target);
    };
    window.addEventListener('popstate', onBack);
    return () => {
      session.current = 0;
      window.removeEventListener('popstate', onBack);
      entries.current = [];
    };
  }, [navigation]);
  return (state: NavigationState | undefined) => {
    const id = session.current;
    if (!id || !state) return;
    const depth = state.index;
    if (state.routes[0]?.name === 'Profile') entries.current = [];
    const delta = depth - current.current;
    current.current = depth;
    if (delta > 0) entries.current.length = depth;
    // Preserve the parent tab and its mounted route keys on browser back.
    entries.current[depth] = state;
    for (let i = 0; i < depth; i++)
      entries.current[i] = { ...state, index: i, routes: state.routes.slice(0, i + 1) };
    if (!delta || moving.current) return;
    try {
      if (delta < 0) {
        moving.current = true;
        window.history.go(delta);
      } else
        for (let i = depth - delta + 1; i <= depth; i++)
          window.history.pushState({ dut: id, depth: i }, '');
    } catch {
      session.current = 0;
    }
  };
}
