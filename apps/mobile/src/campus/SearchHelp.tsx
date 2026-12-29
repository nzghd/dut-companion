import { useEffect, useState } from 'react';
import ExternalLink from 'lucide-react-native/icons/external-link';
import type { Campus } from '@dut/domain';
import { useApp, useNav } from '../runtime';
import { Button, Chip, Line, Panel, Row, Stack, Sub, Txt } from '../ui';
import { visit } from '../notices/open';
import { pages, type PageKey } from './references';
import { helpFor, requestedCampus, type Intent } from './help';
import { upcomingTalks } from './talks';
import { railHelp, requestedTrip, stations } from './rail';

function Upcoming({ campus, host = '' }: { campus: Campus; host?: string }) {
  const { clock } = useApp();
  const nav = useNav();
  const [now, tick] = useState(() => clock.now());
  const rows = upcomingTalks(now, campus, host);
  useEffect(() => {
    if (!rows.length) return;
    const timer = setInterval(() => tick(clock.now()), 15000);
    return () => clearInterval(timer);
  }, [clock, rows.length]);
  if (!rows.length) return <Sub>未来 7 天暂无已核实开讲时间的场次。可查院系最新预告。</Sub>;
  return (
    <Stack gap={10}>
      <Txt size={14} weight="600" tone="teal">
        未来 7 天 · 已核对开讲时间
      </Txt>
      {rows.map((t) => (
        <Stack key={t.page} gap={5}>
          <Line />
          <Txt weight="600" size={15} selectable>
            {t.title}
          </Txt>
          <Txt size={14} tone="accent">
            {t.day}　{t.start}–{t.end}
          </Txt>
          <Sub>{t.venue} · 旁听与预约要求待确认</Sub>
          <Row wrap>
            <PageLink page={t.page} />
            <Button
              kind="soft"
              label="加入个人计划"
              a11y={'计划听报告，' + t.title}
              onPress={() =>
                nav.push('Editor', { date: t.day, title: t.start + ' ' + t.title + ' · ' + t.venue })
              }
            />
          </Row>
        </Stack>
      ))}
    </Stack>
  );
}

export function PageLink({ page }: { page: PageKey }) {
  const { notify } = useApp();
  const [label, url] = pages[page];
  return (
    <Button
      label={label}
      testID={'campus-page-' + page}
      kind="link"
      icon={ExternalLink}
      onPress={() => void visit(url, notify)}
    />
  );
}

export function SearchHelp({
  intent,
  query,
  host,
  area,
  onQuery,
}: {
  intent: Intent;
  query: string;
  host?: string;
  area?: string;
  onQuery?: (q: string) => void;
}) {
  const { state, seed } = useApp();
  const nav = useNav();
  const suggested = requestedCampus(query, requestedCampus(area ?? '', state.profile.campus));
  const [selected, select] = useState<Campus>(suggested);
  const [show, expand] = useState(false);
  const choose = intent === 'study' || intent === 'travel' || intent === 'power';
  const campus = choose ? selected : suggested;
  const [trip, setTrip] = useState(() => requestedTrip(query));
  const rail = intent === 'travel' && campus === 'panjin';
  const help = rail ? railHelp(trip) : helpFor(intent, campus, query, host);
  const more = help.more;
  return (
    <Panel testID={'help-' + intent}>
      <Txt tone="teal" size={13} weight="600">
        {rail ? '交通查询' : '校方服务'} ·{' '}
        {campus === 'unknown' || !choose ? '查找入口' : seed.campusLabels[campus] + '校区参考'}
      </Txt>
      {choose && (
        <Row wrap gap={6}>
          {(['lingshui', 'kaifaqu', 'panjin'] as const).map((x) => (
            <Chip
              key={x}
              label={seed.campusLabels[x]}
              active={x === campus}
              onPress={() => {
                select(x);
                expand(false);
              }}
            />
          ))}
        </Row>
      )}
      {rail && (
        <Stack gap={6}>
          <Row wrap gap={6}>
            {[false, true].map((inbound) => (
              <Chip
                key={String(inbound)}
                label={inbound ? '回学校' : '从学校出发'}
                active={trip.inbound === inbound}
                onPress={() => {
                  setTrip({ ...trip, inbound });
                  expand(false);
                }}
              />
            ))}
          </Row>
          <Row wrap gap={6}>
            {stations.map((station) => (
              <Chip
                key={station}
                label={station}
                active={trip.station === station}
                onPress={() => {
                  setTrip({ ...trip, station });
                  expand(false);
                }}
              />
            ))}
          </Row>
        </Stack>
      )}
      <Txt weight="700" size={17} selectable>
        {help.title}
      </Txt>
      <Sub selectable>{help.body}</Sub>
      {help.warning && <Sub warn>{help.warning}</Sub>}
      {intent === 'lecture' && <Upcoming campus={campus} host={host} />}
      {show && help.detail && <Sub selectable>{help.detail}</Sub>}
      <Row wrap gap={8}>
        {intent === 'work' && (
          <Button
            kind="soft"
            label="记录投递计划"
            onPress={() =>
              nav.push('Editor', {
                title: /实习/.test(query) ? '核对实习条件，准备投递简历' : '核对校招岗位和投递截止日',
              })
            }
          />
        )}
        {help.detail && (
          <Button kind="soft" label={show ? '收起说明' : '查看说明'} onPress={() => expand(!show)} />
        )}
        {more && (
          <Button
            kind="soft"
            label={'改查「' + more + '」通知'}
            onPress={() => (onQuery ? onQuery(more) : nav.push('Notices', { query: more }))}
          />
        )}
        {help.links
          .filter((id) => show || !help.detail || !['pjT1', 'pjOutbound'].includes(id))
          .map((id) => (
            <PageLink key={id} page={id} />
          ))}
      </Row>
    </Panel>
  );
}
