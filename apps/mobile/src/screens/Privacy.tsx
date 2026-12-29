import React, { useState } from 'react';
import { type ClearSection } from '../data/types';
import { useApp, useNav } from '../runtime';
import { Button, Item, Line, Message, Page, Panel, Row, Section, Sub, Txt } from '../ui';
import { files } from '../materials/files';
import { cardIds } from '../materials/model';
import { tutor, useTutor } from '../materials/tutor/session';
import Trash2 from 'lucide-react-native/icons/trash';

const categories: Record<ClearSection, [string, string]> = {
  recent: ['最近浏览', '删除本机最近阅读记录。'],
  favorites: ['收藏', '取消所有收藏，保留已下载文件和个人计划。'],
  files: ['下载文件', '删除已保存的原创 PDF 和临时预览，保留收藏和计划。'],
  steps: ['指南进度', '清空勾选和上次阅读位置。单独建立的计划仍会保留。'],
  competitions: [
    '竞赛目录与偏好',
    '清除本机保存的赛事名称、页码、目录条件、证书日期和搜索偏好，保留原 PDF、收藏和个人计划。',
  ],
  tasks: ['个人计划', '删除所有待办和已完成事项，并取消相关本地提醒。'],
  profile: ['校园偏好', '清除校区、学院、入学年级和外观设置。下次可重新选择或跳过。'],
  all: [
    '全部个人记录',
    '删除通知记录和缓存、本机偏好、竞赛目录、收藏、浏览、下载、步骤和所有计划，同时取消相关提醒。应用自带资料仍可使用。',
  ],
};
export function Privacy() {
  const { commit, state, notify } = useApp();
  const nav = useNav();
  const session = useTutor();
  const [target, setTarget] = useState<ClearSection | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  async function clear(section: ClearSection) {
    if (busy) return;
    setBusy(true);
    setFailure('');
    if (section === 'all') tutor.disable();
    const previous = cardIds.filter((id) => state.files.includes(id));
    const erase = section === 'files' || section === 'all';
    let committed = false;
    try {
      if (erase) for (const id of cardIds) files.remove(id);
      const saved = await commit({ type: 'clear', section }, '已清除' + categories[section][0]);
      if (!saved) {
        if (erase) for (const id of previous) await files.save(id);
        setFailure('未能完成清除。请检查文件、通知权限和本机存储后重试。');
        return;
      }
      committed = true;
      const notices = require('../notices/store') as typeof import('../notices/store');
      if (section === 'all') notices.clearNotices();
      else if (section === 'favorites' || section === 'recent')
        notices.clearMarks(section === 'favorites' ? 'saved' : 'read');
      setTarget(null);
    } catch {
      if (erase && !committed) await Promise.allSettled(previous.map((id) => files.save(id)));
      const msg = committed
        ? '其他记录已清除。通知记录未完全清除，可到“来源与更新”重试。'
        : '部分本地文件暂时无法清除，请稍后再试。';
      setFailure(msg);
      if (committed) notify(msg);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page title="隐私与数据清除">
      {target ? (
        <Panel>
          <Txt size={22} weight="700" heading>
            确认清除{categories[target][0]}？
          </Txt>
          <Txt>{categories[target][1]}</Txt>
          <Message warn>此操作无法撤销。</Message>
          {failure ? <Sub warn>{failure}</Sub> : null}
          <Row>
            <Button
              grow
              label="取消"
              kind="border"
              disabled={busy}
              onPress={() => {
                setTarget(null);
                setFailure('');
              }}
            />
            <Button
              grow
              label="确认清除"
              kind="danger"
              disabled={busy}
              onPress={() => void clear(target)}
            />
          </Row>
        </Panel>
      ) : (
        <>
          <Panel>
            <Txt weight="600" size={18}>
              数据保存在这台设备上
            </Txt>
            <Txt>
              不用注册。应用不接收校园账号密码，不上传浏览和搜索记录。普通搜索词仅在当前页面使用。
            </Txt>
            <Sub>
              导入竞赛目录时在本机识别，确认后保存目录名称、适用范围、竞赛名和页码，不保存原 PDF
              和全文。手动保存的兴趣与证书日期可单独清除。
            </Sub>
            <Sub>
              打开外部链接后，网站和系统浏览器按各自的隐私规则运行。分享或复制由你手动触发，已交给其他应用的副本不受这里的清理影响。
            </Sub>
            <Sub>
              本地通知仅用于个人提醒，系统可能延迟送达。可以拒绝权限或在系统设置中关闭通知，计划仍能保存。
            </Sub>
          </Panel>
          <Panel>
            <Txt weight="600" size={18}>
              AI 辅导 · {session ? '本次会话已开启' : '已关闭'}
            </Txt>
            <Sub>
              默认关闭。只有你确认发送后，应用才会将预览里的题目、作答、教学指令和模型参数发送给所选服务商，使用你提供的
              API 密钥认证。不会附带校内文件、收藏和计划。
            </Sub>
            <Sub>
              密钥仅在会话内存中使用，作答和回复不写入学习记录。服务商可能收费并保留已发送的数据，本机清除不能撤回请求。
            </Sub>
            {session && <Button label="关闭并清除密钥" kind="danger" onPress={() => tutor.disable()} />}
          </Panel>
          <Panel>
            <Txt weight="600" size={18}>
              校园通知
            </Txt>
            <Sub>
              已读、收藏、关注只保存在本机。手机上手动更新或开启自动更新后，会向学校公开网站请求栏目及部分原文。原站会收到网络地址等正常访问数据，不发送账号、搜索词或个人计划。
            </Sub>
            <Button label="通知来源与清除" kind="soft" onPress={() => nav.push('NoticeSettings')} />
          </Panel>
          <Section title="分项清除">
            <Panel flat>
              {(Object.keys(categories) as ClearSection[])
                .filter((x) => x !== 'all')
                .map((key, i) => (
                  <React.Fragment key={key}>
                    {i > 0 && <Line />}
                    <Item title={'清除' + categories[key][0]} onPress={() => setTarget(key)} />
                  </React.Fragment>
                ))}
            </Panel>
          </Section>
          <Button
            icon={Trash2}
            label="清除全部个人记录"
            kind="danger"
            onPress={() => setTarget('all')}
          />
        </>
      )}
    </Page>
  );
}
