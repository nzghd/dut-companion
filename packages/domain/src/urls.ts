import type { Source } from './model';
import { departmentPages } from './recommendation';

// Review changes to this allowlist in code. Content files may not add hosts.
const universityHosts = new Set([
  'yx.dlut.edu.cn',
  'its.dlut.edu.cn',
  'portal.dlut.edu.cn',
  'webvpn.dlut.edu.cn',
  'teach.dlut.edu.cn',
  'www.dlut.edu.cn',
  'lib.dlut.edu.cn',
  'futureschool.dlut.edu.cn',
  'gs.dlut.edu.cn',
  'info.dlut.edu.cn',
  'chuangxin.dlut.edu.cn',
]);
const communityHosts = new Set(['github.com', 'man.naosi.org']);
const externalHosts = new Set(['portal.dlut.edu.cn', 'webvpn.dlut.edu.cn']);

function parseEntry(input: string, kind?: Source['kind']) {
  // All public v1 entries are static. Do not accept query strings or fragments
  // which might carry a credential or redirect, even on an approved host.
  if (typeof input !== 'string' || /[\s\\\u0000-\u001f\u007f?#]/u.test(input)) return null;
  const match = /^https:\/\/([a-z0-9.-]+)(?::443)?(?:\/|$)/i.exec(input);
  if (!match || /%(?:2f|5c)/i.test(input)) return null;
  try {
    const url = new URL(input);
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== 'https:' ||
      host !== match[1].toLowerCase() ||
      url.port ||
      url.username ||
      url.password
    )
      return null;
    if (host === 'github.com' && !/^\/(?:libdlut\/libdlut|zhg1997\/ssdut)\/?$/.test(url.pathname))
      return null;
    const allowed =
      (kind !== 'community' &&
        (universityHosts.has(host) || Object.values(departmentPages).some((url) => input === url))) ||
      (kind !== 'official' && communityHosts.has(host));
    if (!allowed) return null;
    const path = decodeURIComponent(url.pathname);
    if (/[\\\u0000-\u001f\u007f?#]/u.test(path) || /%[0-9a-f]{2}/i.test(path)) return null;
    return { host, path };
  } catch {
    return null;
  }
}

export function approvedUrl(input: string, kind?: Source['kind']): boolean {
  return parseEntry(input, kind) !== null;
}

export function browserMode(source: Source): Source['openMode'] {
  const entry = parseEntry(source.url, source.kind);
  if (!entry) throw new Error('未审核的链接，已阻止打开');
  const restricted =
    externalHosts.has(entry.host) ||
    source.evidence === 'officialReference' ||
    source.category === 'service' ||
    /\/(?:login|signin|auth|authserver|oauth2?|sso|cas|pay|payment)(?:[./]|$)/i.test(entry.path);
  return restricted ? 'systemBrowser' : source.openMode;
}
