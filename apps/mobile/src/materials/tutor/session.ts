import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { createTutor } from './protocol';

export const tutorAvailable =
  Platform.OS !== 'web' ||
  (typeof location !== 'undefined' &&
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
if (Platform.OS === 'web') {
  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => tutor.disable());
} else {
  AppState.addEventListener('change', (state) => {
    if (state === 'background') tutor.disable();
  });
}
