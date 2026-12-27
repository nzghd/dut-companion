import { browserLauncher } from './policy';

function external(url: string) {
  const win = window.open('about:blank', '_blank');
  if (!win) throw new Error('浏览器已拦截窗口');
  win.opener = null;
  win.location.replace(url);
  return Promise.resolve();
}
export const launcher = browserLauncher({
  online: async () => navigator.onLine,
  external,
  panel: external,
  copy: (text) => navigator.clipboard.writeText(text),
});
