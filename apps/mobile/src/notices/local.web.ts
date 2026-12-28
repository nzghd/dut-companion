import type { Send } from '@dut/content/src/notices/refresh';
export const readValue = (key: string) => localStorage.getItem(key);
export const writeValue = (key: string, value: string | null) =>
  value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
// Keep the portable HTML and ordinary web app offline. Hosted campuses can use the dedicated public page.
export const available = false;
export const send: Send = async () => {
  throw Error('网页只读取内置索引');
};
