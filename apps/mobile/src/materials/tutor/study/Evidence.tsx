import { useState } from 'react';
import { Button, Stack, Sub, Txt, useColors } from '../../../ui';
import { evidenceFor, locationOf, type Excerpt } from './material';

export function SourceText({ selected }: { selected: readonly Excerpt[] }) {
  return (
    <Stack gap={12}>
      {selected.map((item, i) => (
        <Stack gap={4} key={item.block.id}>
          <Txt size={14} tone="accent" weight="600">
            [{i + 1}] {locationOf(item)}
          </Txt>
          <Txt size={15} selectable testID={'study-source-' + (i + 1)}>
            {item.text}
          </Txt>
        </Stack>
      ))}
    </Stack>
  );
}

export function Evidence({
  reply,
  selected,
  testID,
}: {
  reply: string;
  selected: readonly Excerpt[];
  testID: string;
}) {
  const { matches, unmatched, body } = evidenceFor(reply, selected);
  const [expanded, show] = useState(false);
  const referenced = Array.from(new Set(matches.map((x) => x.number)));
  const c = useColors();
  return (
    <>
      {!!body && (
        <Txt selectable testID={testID}>
          {body}
        </Txt>
      )}
      <Stack
        gap={7}
        testID="study-evidence"
        style={{ borderLeftWidth: 3, borderColor: c.border, paddingLeft: 12 }}
      >
        {matches.map((m, i) => (
          <Stack gap={4} key={i}>
            <Txt size={14} weight="600" tone="teal">
              {m.original ? '原文匹配' : '仅匹配编辑稿'} · [{m.number}] {m.position}
            </Txt>
            <Txt selectable size={14}>
              {m.quote}
            </Txt>
          </Stack>
        ))}
        {unmatched && (
          <Sub warn>
            {matches.length ? '部分引文未找到，请对照选段。' : '没有找到可核对的逐字引文，请回看选段。'}
          </Sub>
        )}
        {!!matches.length && <Sub>只核对了文字。请再判断引文能否支持这段解释。</Sub>}
      </Stack>
      <Button
        kind="link"
        label={expanded ? '收起选段上下文' : '对照选段上下文'}
        onPress={() => show(!expanded)}
      />
      {expanded && (
        <Stack testID="study-context">
          {selected.map((item, index) =>
            unmatched || referenced.includes(index + 1) ? (
              <Stack key={item.block.id} gap={4}>
                <Txt size={14} weight="600" tone="accent">
                  [{index + 1}] {locationOf(item)}
                </Txt>
                <Txt selectable size={15}>
                  {item.text}
                </Txt>
              </Stack>
            ) : null,
          )}
        </Stack>
      )}
    </>
  );
}
