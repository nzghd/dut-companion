import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { fileName, shareName, hasCard, original, fileSize, type CardId, type FileStore } from './model';

const renderer =
  Platform.OS === 'android'
    ? requireOptionalNativeModule<{ render(location: string): Promise<string> }>('CardPreview')
    : null;

function local(id: CardId, cache = false) {
  if (!hasCard(id)) throw Error('这份文件没有保存或分享权限。');
  return new File(cache ? Paths.cache : Paths.document, fileName(id));
}
async function materialize(id: CardId, cache: boolean) {
  const file = local(id, cache);
  if (file.exists && file.size === fileSize(id) && (await file.base64()) === original(id)) return file;
  // Keep an intact older copy until all bytes have been checked.
  const temp = new File(cache ? Paths.cache : Paths.document, fileName(id) + '.part');
  if (temp.exists) temp.delete();
  temp.create({ overwrite: true });
  try {
    await temp.write(original(id), { encoding: 'base64' });
    if (!temp.exists || temp.size !== fileSize(id) || (await temp.base64()) !== original(id))
      throw Error('文件保存不完整');
    await temp.move(file, { overwrite: true });
    return file;
  } catch (error) {
    if (temp.exists && temp.uri !== file.uri) temp.delete();
    throw error;
  }
}
// Serialize preview/save/share for each card; the user may tap Save during first render.
const writes = new Map<CardId, Promise<File>>();
function readOrWrite(id: CardId, persist = false) {
  const pending = writes.get(id);
  const work = (pending ?? Promise.resolve())
    .catch(() => {})
    .then(() => materialize(id, !persist && !local(id).exists));
  writes.set(id, work);
  return work.finally(() => {
    if (writes.get(id) === work) writes.delete(id);
  });
}
function forShare(id: CardId) {
  if (!hasCard(id)) throw Error('不可分享这份资料。');
  return new File(Paths.cache, shareName(id));
}
export const files: FileStore = {
  exists(id) {
    const file = local(id);
    return file.exists && file.size > 0;
  },
  async save(id) {
    await readOrWrite(id, true);
  },
  remove(id) {
    for (const file of [
      local(id),
      local(id, true),
      forShare(id),
      new File(Paths.document, fileName(id) + '.part'),
      new File(Paths.cache, fileName(id) + '.part'),
    ])
      if (file.exists) file.delete();
  },
  async preview(id) {
    const file = await readOrWrite(id);
    if (Platform.OS === 'ios') return file.uri;
    if (!renderer) throw Error('此运行环境缺少 PDF 渲染模块');
    const data = await renderer.render(file.uri);
    return 'data:image/png;base64,' + data;
  },
  async open(id) {
    const file = await readOrWrite(id);
    if (!(await file.canPreview({ mimeType: 'application/pdf' })))
      throw Error('缺少系统 PDF 阅读器，可直接阅读此页。');
    await file.preview({ mimeType: 'application/pdf', title: shareName(id) });
  },
  async share(id) {
    if (!(await Sharing.isAvailableAsync())) throw Error('此系统无法打开分享面板。');
    const file = await readOrWrite(id);
    const outgoing = forShare(id);
    // Keep the temporary export until the receiver reads it. Clear it on download deletion.
    await file.copy(outgoing, { overwrite: true });
    await Sharing.shareAsync(outgoing.uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: '分享原创复习卡',
    });
  },
};
