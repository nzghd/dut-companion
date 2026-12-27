import { approvedUrl, browserMode, type Source } from '@dut/domain';

export type BrowserLauncher = {
  open(source: Source, external?: boolean): Promise<string>;
  copyLink(source: Source): Promise<string>;
  copyText(text: string): Promise<string>;
};

export function browserLauncher(deps: {
  online(): Promise<boolean>;
  panel(url: string): Promise<void>;
  external(url: string): Promise<void>;
  copy(text: string): Promise<void>;
}): BrowserLauncher {
  async function copyText(text: string) {
    try {
      await deps.copy(text);
      return '已复制';
    } catch {
      return '无法访问剪贴板，请长按文字手动复制。';
    }
  }
  return {
    copyText,
    async copyLink(source) {
      return approvedUrl(source.url, source.kind) ? copyText(source.url) : '链接未经审核，已拦截。';
    },
    async open(source, external = false) {
      if (!approvedUrl(source.url, source.kind)) return '链接未经审核，已拦截。';
      try {
        if (!(await deps.online())) return '当前离线。联网后再打开原文，仍可阅读本地摘要。';
        await (external || browserMode(source) === 'systemBrowser' ? deps.external : deps.panel)(
          source.url,
        );
        // Launching a browser says nothing about a remote site's response or credentials.
        return '若网页未加载，请检查网络或改用系统浏览器。';
      } catch {
        return '无法打开网页。请检查网络和浏览器，或复制原始公开链接。';
      }
    },
  };
}
