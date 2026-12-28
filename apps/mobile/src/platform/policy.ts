import { approvedUrl, browserMode, type Source } from '@dut/domain';

export type BrowserLauncher = {
  open(source: Source, external?: boolean): Promise<string>;
  study(id: string): Promise<string>;
  contest(id: string, url: string): Promise<string>;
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
    async study(id) {
      const { materialUrl } = require('../materials/catalog') as typeof import('../materials/catalog');
      const url = materialUrl(id);
      if (!url) return '链接未经审核，已拦截。';
      try {
        if (!(await deps.online())) return '当前离线。可以先做本课练习，联网后再打开原站。';
        await deps.external(url);
        return '已请求系统浏览器打开。访问条件和附件以原站为准。';
      } catch {
        return '浏览器未能打开，请复制链接后重试。';
      }
    },
    async contest(id: string, url: string) {
      const { approvedContestLink } =
        require('../competitions/catalogue') as typeof import('../competitions/catalogue');
      if (!approvedContestLink(id, url)) return '链接未经审核，已拦截。';
      try {
        if (!(await deps.online())) return '当前离线。联网后可打开赛事原文。';
        await deps.external(url);
        return '已请求系统浏览器打开，请在原站核对赛季和报名条件。';
      } catch {
        return '未能打开浏览器，可复制链接后重试。';
      }
    },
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
