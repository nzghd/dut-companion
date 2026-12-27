import { browserMode, type Seed } from '@dut/domain';

function field(value: string): string {
  // Input is editorial text. Escape table delimiters, HTML and inline Markdown.
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[\\|\[\]()*_~`!]/g, '\\$&');
}

function link(label: string, url: string): string {
  return `[${field(label)}](<${new URL(url).href.replace(/\|/g, '%7C')}>)`;
}

export function sourceRegister(seed: Seed): string {
  const official = seed.sources.filter((s) => s.kind === 'official').length;
  const rows = seed.sources.map((s) => {
    const kind = s.kind === 'official' ? '校方' : '社区';
    const mode = browserMode(s) === 'systemBrowser' ? '外部浏览器' : '浏览器面板';
    const evidence = s.referenceUrl ? link('列出入口的出处', s.referenceUrl) : '公开页';
    const scope = [field(s.scopeNote), s.historicalExample ? '历史示例' : '']
      .filter(Boolean)
      .join(' · ');
    return [
      s.id,
      link(s.title, s.url),
      kind + ' · ' + field(s.publisher),
      scope,
      s.publishedOn ?? '未提供',
      s.checkedAt,
      mode + ' · ' + evidence,
    ].join(' | ');
  });

  return [
    '# 大工同行来源登记表',
    '',
    `内容版本 ${seed.asOf}，共 ${rows.length} 个入口，其中校方 ${official} 个、社区 ${rows.length - official} 个。由 \`pnpm content:build\` 根据种子生成，修改请走[复核流程](../../docs/content.md)。`,
    '',
    '日期与来源沿用种子中的记录。核对日只表示编辑登记的检查日期，未验证登录、服务可用性或个人资格。公开链接只作指引，外部正文、软件和课程文件均未随包分发。实际办理请以对应原站为准。',
    '',
    '| ID | 原文或入口 | 发布方 | 适用说明 | 发布日 | 核对日 | 打开方式与依据 |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map((row) => `| ${row} |`),
    '',
  ].join('\n');
}
