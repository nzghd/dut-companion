import { Linking, Platform } from 'react-native';
import { validateOpen } from '@dut/content/src/notices/actions';
import { directory, publicRoot } from '@dut/content/src/notices/sources';
import { isCampusPage } from '../campus/references';

// Open only registered directories or canonical citation links. Never interpret an arbitrary deep link.
export async function visit(url: string, notify: (message: string) => void, sourceId?: string) {
  const ok = sourceId
    ? validateOpen(sourceId, url)
    : isCampusPage(url) || url === publicRoot || directory.some((s) => s.url === url);
  if (!ok) {
    notify('网址未通过校验，请从来源目录进入。');
    return;
  }
  try {
    if (Platform.OS === 'web') window.open(url, '_blank', 'noopener,noreferrer');
    else await Linking.openURL(url);
  } catch {
    notify('暂时无法打开，请检查系统浏览器。');
  }
}
