// Use a single portable path component for exports made from course titles.
const forbidden = /[<>:"/\\|?*\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/gu;
const device = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9]) *(?:\.|$)/i;

export function sanitizeFileName(title: string, extension: string) {
  if (!/^\.[a-z0-9]{1,12}$/i.test(extension)) throw new Error('导出扩展名无效');
  const cleaned = title
    .normalize('NFC')
    .replace(forbidden, '_')
    .replace(/^[.\s]+|[.\s]+$/gu, '');
  const label = cleaned || '复习卡';
  let stem = device.test(label.normalize('NFKC')) ? '_' : '';
  let remaining = 255 - extension.length - stem.length;
  for (const scalar of label) {
    const n = scalar.codePointAt(0)!;
    remaining -= n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4;
    if (remaining < 0) break;
    stem += scalar;
  }
  return stem.replace(/[.\s]+$/gu, '') + extension;
}

export function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return '未知大小';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let unit = 0;
  let amount = bytes;
  while (amount >= 1000 && unit + 1 < units.length) {
    amount /= 1000;
    unit++;
  }
  return amount.toFixed(unit ? 1 : 0) + ' ' + units[unit];
}
