import { material, maxFile, type PageText, type Photo } from './material';
import { officePages, decodeText } from './office';

export type ImportMode = 'file' | 'camera' | 'gallery';
export type Report = (text: string) => void;
export type ReaderMessage =
  | { type: 'progress'; n: number; count: number; scanned: boolean }
  | { type: 'cancel' }
  | { type: 'error'; reason: string }
  | { type: 'result'; kind: 'pdf' | 'image'; pages: PageText[]; total: number; photo?: Photo }
  | { type: 'file'; format: 'text' | 'pptx' | 'docx'; data: string };
export const formatOf = (name: string) => {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'pdf' || ext === 'pptx' || ext === 'docx') return ext;
  if (['txt', 'md', 'markdown'].includes(ext)) return 'text';
  if (['png', 'jpeg', 'jpg', 'webp'].includes(ext)) return 'image';
  throw Error(ext === 'ppt' || ext === 'doc' ? 'legacy' : 'format');
};
export function readBody(kind: 'text' | 'pptx' | 'docx', bytes: Uint8Array) {
  if (bytes.length > maxFile) throw Error('size');
  if (kind === 'text') return material('text', [{ page: 1, text: decodeText(bytes) }]);
  return material(kind, officePages(kind, bytes));
}
export function progress(message: Extract<ReaderMessage, { type: 'progress' }>) {
  return (
    (message.scanned ? '正在本机识别图片文字' : '正在本机读取正文') +
    ' · ' +
    message.n +
    ' / ' +
    message.count
  );
}
const messages: Record<string, string> = {
  unsupported: '此版本未包含文件读取功能。请使用新版客户端或粘贴文字。',
  camera: '无法使用相机。请检查相机权限，或从相册、文件中选择照片。',
  size: '单个文件限 16 MB。可先导出所需章节，或粘贴文字。',
  dense: '内容过长或图片过大，请拆成小节或裁剪后再选。',
  empty: '没有读到可选文字。请换一页、截取清晰照片或粘贴原文。',
  encoding: '文本编码无法识别，请另存为 UTF-8 文本或粘贴原文。',
  format: '请选择 PDF、PPTX、DOCX、TXT、MD 或 JPG、PNG、WebP 图片。',
  legacy: '旧版 PPT、DOC 请先另存为 PPTX、DOCX 或 PDF。',
  office: '无法读取文档正文。请检查文件完整性和加密状态，或另存为 PDF。',
  range: '起始页超出这份 PDF 的页数，请调小后重新选择。',
  image: '请选择清晰的 JPG、PNG 或 WebP 图片，也可粘贴题目。',
  password: '此 PDF 已加密，请改用可阅读的选段。',
  scan: '这张图片的文字识别失败，请换清晰照片或直接粘贴文字。',
  timeout: '本机读取超时，请选较小的文件，或粘贴一段原文。',
};
export const readError = (error: unknown) => {
  const code = error instanceof Error ? error.message : '';
  return Object.prototype.hasOwnProperty.call(messages, code)
    ? messages[code]
    : '未能在本机读取，请换一份文件或粘贴原文。';
};
