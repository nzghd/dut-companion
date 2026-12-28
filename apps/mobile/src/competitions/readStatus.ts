import type { PageText } from './model';
export type Progress = (message: string) => void;
export type ReaderMessage =
  | { type: 'progress'; n: number; count: number; scanned: boolean }
  | { type: 'result'; pages: PageText[] }
  | { type: 'cancel' }
  | { type: 'error'; reason: string };
export function progressText(update: ReaderMessage) {
  if (update.type !== 'progress') return '正在本机读取…';
  return (
    (update.scanned ? '正在识别扫描件' : '正在读取文字') +
    ' · ' +
    update.n +
    ' / ' +
    update.count +
    ' 页'
  );
}
const messages: Record<string, string> = {
  size: '文件超过 16 MB，请仅导入竞赛目录所在页。',
  format: '这份文件不像 PDF，请检查格式后重试。',
  password: 'PDF 已加密，请选择你有权读取且已解密的版本。',
  pages: '一次最多读取 50 页，请仅选择竞赛目录所在页。',
  dense: '页面文字过多，请提取竞赛表后重试。',
  scan: '扫描件识别未完成，可粘贴赛事名称后核对。',
  timeout: '本次识别耗时较长，建议只选目录所在页或粘贴名称。',
  unsupported: '当前环境未安装离线读取组件，请使用完整版或粘贴名单。',
};
export function errorText(reason = 'read') {
  return new Error(messages[reason] || '无法读取这个 PDF。请检查文件，或粘贴竞赛名称。');
}
