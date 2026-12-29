import store from 'expo-sqlite/kv-store';
import type { Send } from '@dut/content/src/notices/refresh';

export const readValue = (key: string) => store.getItemSync(key);
export const writeValue = (key: string, value: string | null) =>
  value === null ? store.removeItemSync(key) : store.setItemSync(key, value);
export const available = true;
export const send: Send = (url, init) => {
  const { fetch } = require('expo/fetch') as typeof import('expo/fetch');
  return fetch(url, init);
};
