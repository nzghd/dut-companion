import { repository } from './versions';

export function contentRepository() {
  const key = 'dut-companion:content';
  return repository({
    read: () => localStorage.getItem(key),
    write: (body) => localStorage.setItem(key, body),
  });
}
