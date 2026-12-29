import { useState } from 'react';
import { guideSources, recommendationScope, type Profile } from '@dut/domain';
import { useApp, useNav } from '../runtime';
import { Button, Panel, Row, Stack, Sub, Txt } from '../ui';

export function Recommendation({ profile, compact = false }: { profile: Profile; compact?: boolean }) {
  const { state, seed } = useApp();
  const nav = useNav();
  const [show, expand] = useState(false);
  const kind = recommendationScope(profile);
  const step = seed.guides.find((g) => g.id === 'recommend')?.steps[0];
  if (!step) return null;
  const primary = guideSources(step, profile)[0];
  const first = seed.sources.find((s) => s.id === primary);
  const label = primary === 'teach' ? '学院待确认' : first?.publisher;
  const mine = state.competitions.lists.filter(
    (p) =>
      p.purpose === '推免' &&
      !!profile.faculty &&
      profile.faculty !== 'other' &&
      !!profile.cohort &&
      p.faculty === profile.faculty &&
      p.cohort === profile.cohort,
  );
  const bullets = kind
    ? (require('../competitions/policy') as typeof import('../competitions/policy')).notes[kind]
    : [];
  const matched = state.profile.faculty === profile.faculty && state.profile.cohort === profile.cohort;
  return (
    <Panel testID="recommendation-scope">
      <Stack gap={7}>
        <Txt weight="600" tone="teal" size={13}>
          本院推荐 · {label} · {profile.cohort ? profile.cohort + ' 级' : '年级待确认'}
        </Txt>
        {kind ? (
          <>
            <Txt weight="700" size={17}>
              {kind === 'math24' ? '数院推免 · 竞赛计分摘要' : '人工智能两班 · 竞赛认定摘要'}
            </Txt>
            {kind === 'ai24' && <Sub warn>仅供人工智能（未来技术班、创新班）核对。请先确认班型。</Sub>}
            <Sub selectable>{bullets[0]}</Sub>
            {show &&
              bullets.slice(1).map((text) => (
                <Sub selectable key={text}>
                  {text}
                </Sub>
              ))}
            <Sub>只整理了竞赛部分。完整排名公式、资格和修订附件请向学院核对。</Sub>
          </>
        ) : (
          <Sub>
            {primary === 'teach' || !profile.cohort
              ? '请先核对学院、专业和入学年级，再找本院本科生推免办法。'
              : '本机尚未内置该年级和学院的计分摘要。请查本院的推荐办法与修订附件。'}
          </Sub>
        )}
        {mine.length > 0 && (
          <Sub>本机已有 {mine.length} 份同学院同年级的推免目录，班型和版本仍需核实。</Sub>
        )}
      </Stack>
      <Row wrap>
        {kind && (
          <Button
            kind="soft"
            label={show ? '收起计分摘要' : '展开计分摘要'}
            onPress={() => expand(!show)}
          />
        )}
        {compact && primary !== 'teach' && (
          <Button
            kind="link"
            label="本院通知目录"
            onPress={() => nav.push('Entry', { entry: 'source:' + primary })}
          />
        )}
        {compact && matched && (
          <Button
            kind="link"
            label="查看保研指南"
            onPress={() => nav.push('Entry', { entry: 'guide:recommend' })}
          />
        )}
        {(!profile.cohort || primary === 'teach') && (
          <Button kind="link" label="填写学院和年级" onPress={() => nav.push('Profile')} />
        )}
        {!compact && (
          <Button
            kind="link"
            label={mine.length ? '查看本机推免目录' : '导入本院竞赛目录'}
            onPress={() => nav.push('Policies')}
          />
        )}
      </Row>
    </Panel>
  );
}
