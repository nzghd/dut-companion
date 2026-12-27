import { shareName, original, hasCard, type CardId, type FileStore } from './model';
function key(id: CardId) {
  if (!hasCard(id)) throw Error('不可保存这份资料');
  return 'dut-companion:pdf:' + id;
}
function asFile(id: CardId) {
  const data = localStorage.getItem(key(id)) ?? original(id);
  if (data !== original(id)) throw Error('保存的文件已损坏，请删除后重新保存。');
  const bytes = Uint8Array.from(atob(data), (s) => s.charCodeAt(0));
  return new File([bytes], shareName(id), { type: 'application/pdf' });
}
export const files: FileStore = {
  exists: (id) => !!localStorage.getItem(key(id)),
  async save(id) {
    localStorage.setItem(key(id), original(id));
  },
  remove(id) {
    localStorage.removeItem(key(id));
  },
  async preview(id) {
    asFile(id);
    return null;
  },
  async open(id) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(asFile(id));
    a.download = shareName(id);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
  async share(id) {
    const data = { files: [asFile(id)] };
    if (!navigator.canShare?.(data)) throw Error('当前浏览器不支持文件分享，可导出 PDF。');
    await navigator.share(data);
  },
};
