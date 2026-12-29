import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { createTutor } from './protocol';

export const tutorAvailable =
  Platform.OS !== 'web' ||
  (typeof location !== 'undefined' &&
    typeof document !== 'undefined' &&
    !document.documentElement.hasAttribute('data-dut-preview') &&
    (location.protocol === 'https:' ||
      (location.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))));

export const tutor = createTutor(async (url, init) => {
  if (!tutorAvailable) throw Error('Offline preview');
  const { fetch } = require('expo/fetch') as typeof import('expo/fetch');
  return fetch(url, init);
});
export const useTutor = () => useSyncExternalStore(tutor.subscribe, tutor.current, tutor.current);

// Do not keep credentials across a backgrounded app or a restored web page.
export function onLeave(clear: () => void) {
  if (Platform.OS !== 'web') {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') clear();
    });
    return () => sub.remove();
  }
  if (typeof window === 'undefined') return;
  const hide = () => {
    if (document.hidden) clear();
  };
  window.addEventListener('pagehide', clear);
  document.addEventListener('visibilitychange', hide);
  return () => {
    window.removeEventListener('pagehide', clear);
    document.removeEventListener('visibilitychange', hide);
  };
}
onLeave(tutor.disable);
