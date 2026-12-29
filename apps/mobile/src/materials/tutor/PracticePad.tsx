import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import Lightbulb from 'lucide-react-native/icons/lightbulb';
import { Button, Chip, Field, Line, Row, Stack, Sub, Txt, useColors } from '../../ui';
import { answerLimit } from './protocol';
import { hasAttempt, needs, stepsOf, type Need } from './scaffold';
import {
  changed,
  checkNextPair,
  editDraft,
  guideDraft,
  reviseStep,
  startReview,
  type Draft,
  type Task,
} from './teaching';

const labels = {
  empty: '先看条件',
  clarify: '说说依据',
  misconception: '先查这一步',
  partial: '接着做',
  complete: '要点相符',
};

type Writer = { draft: Draft; onChange: (draft: Draft) => void };
function CompareStep({ draft, onChange, steps }: Writer & { steps: string[] }) {
  const colors = useColors();
  const review = draft.review!;
  const { index, prediction, revealed } = review;
  const last = index === steps.length - 1;
  const close = () => onChange({ ...draft, review: undefined });
  return (
    <Stack gap={10} style={{ backgroundColor: colors.soft, borderRadius: 13, padding: 14 }}>
      <Row wrap style={{ justifyContent: 'space-between' }}>
        <Txt size={14} tone="softInk" weight="700">
          分步对照 · {index + 1} / {steps.length}
        </Txt>
        <Button kind="link" label="停止对照" onPress={close} />
      </Row>
      {!revealed ? (
        <>
          {index > 0 && <Sub>上一步　{steps[index - 1]}</Sub>}
          <Txt weight="600">
            {index === 0 ? '先想一想，第一步会用到什么？' : '沿着上一步，接下来会得到什么？'}
          </Txt>
          <Field
            label="我的预测"
            multiline
            maxLength={200}
            value={prediction}
            placeholder="可以先写一句，只留本页"
            autoComplete="off"
            spellCheck={false}
            onChangeText={(value) => onChange({ ...draft, review: { ...review, prediction: value } })}
          />
          <Sub>点开会显示这一段解析，可能含有结果。</Sub>
          <Button
            label="看这一步"
            onPress={() => {
              Keyboard.dismiss();
              onChange({ ...draft, sawHelp: true, review: { ...review, revealed: true } });
            }}
          />
        </>
      ) : (
        <>
          {!!prediction.trim() && <Sub>我的预测　{prediction.trim()}</Sub>}
          <Stack gap={4}>
            <Txt size={14} tone="softInk" weight="600">
              参考解析
            </Txt>
            <View accessibilityLiveRegion="polite">
              <Txt selectable testID="comparison-step">
                {steps[index]}
              </Txt>
            </View>
          </Stack>
          <Txt size={15}>你的做法用到了同样的依据吗？方法不同也可以成立。</Txt>
          <Row wrap>
            <Button label="从这步改" kind="primary" onPress={() => onChange(reviseStep(draft))} />
            {last ? (
              <Button label="结束对照" kind="link" onPress={close} />
            ) : (
              <Button
                label="继续下一步"
                kind="link"
                onPress={() =>
                  onChange({ ...draft, review: { index: index + 1, revealed: false, prediction: '' } })
                }
              />
            )}
          </Row>
        </>
      )}
    </Stack>
  );
}

// Shared by bundled exercises, unverified model questions and the local scratchpad.
// The caller controls the mounted draft. No storage or network operation happens here.
export function PracticePad({
  task,
  draft,
  onChange,
  reference,
  busy = false,
}: Writer & {
  task: Task;
  reference?: string;
  busy?: boolean;
}) {
  const c = useColors();
  const [choosing, setChoosing] = useState(false);
  const [before, showBefore] = useState(false);
  const { move, previous, revision } = draft;
  const hasText = !!draft.text.trim();
  const steps = reference ? stepsOf(reference) : [];
  const comparing = !!draft.review && !!steps.length;
  function guide(need?: Need) {
    Keyboard.dismiss();
    setChoosing(false);
    onChange(guideDraft(task, draft, need));
  }
  const edited = changed(draft);
  return (
    <>
      {revision && !comparing && (
        <Stack gap={5}>
          <Row wrap style={{ justifyContent: 'space-between' }}>
            <Txt tone="accent" size={14} weight="600">
              {revision.index === undefined ? '改答对照' : '回到第 ' + (revision.index + 1) + ' 步'} ·{' '}
              {edited ? '已改写' : '试着改写'}
            </Txt>
            <Button
              label={before ? '收起原作答' : '对照原作答'}
              kind="link"
              onPress={() => showBefore(!before)}
            />
          </Row>
          {before && <Sub selectable>{revision.before}</Sub>}
        </Stack>
      )}
      <Field
        label="我的作答"
        placeholder={
          task.topic === '自测' ? '先自己试试，写下变化和理由' : '先写一步，每一步可以另起一行'
        }
        multiline
        value={draft.text}
        maxLength={answerLimit}
        style={{ minHeight: 84, textAlignVertical: 'top', backgroundColor: c.bg }}
        onChangeText={(value) => onChange(editDraft(draft, value))}
        editable={!busy}
        autoComplete="off"
        spellCheck={false}
      />
      {comparing ? (
        <CompareStep draft={draft} onChange={onChange} steps={steps} />
      ) : (
        <>
          {revision && edited && (
            <Field
              label="为什么这样改"
              placeholder="写下依据，只留本页（选填）"
              multiline
              maxLength={240}
              autoComplete="off"
              spellCheck={false}
              editable={!busy}
              value={revision.reason}
              style={{ backgroundColor: c.bg }}
              onChangeText={(reason) =>
                onChange({
                  ...draft,
                  move: undefined,
                  previous: undefined,
                  need: undefined,
                  revision: { ...revision, reason },
                })
              }
            />
          )}
          {!move && previous && previous.status !== 'complete' && hasText && !choosing && (
            <Sub>刚才的问题　{previous.prompt}</Sub>
          )}
          {!move && !choosing && (
            <Row>
              <Button
                grow
                label={
                  hasText
                    ? (draft.submitted && previous) || revision
                      ? '检查改答'
                      : '检查这一步'
                    : '给我起步提示'
                }
                icon={hasText ? undefined : Lightbulb}
                kind={hasText ? 'primary' : 'soft'}
                onPress={() => guide()}
                disabled={busy}
              />
            </Row>
          )}
          {move && !choosing && (
            <View
              accessibilityLiveRegion="polite"
              testID="local-feedback"
              style={{
                backgroundColor: move.status === 'complete' ? c.tealBg : c.soft,
                borderRadius: 13,
                padding: 14,
                gap: 8,
              }}
            >
              <Txt size={14} weight="700" tone={move.status === 'complete' ? 'teal' : 'softInk'}>
                本地提示 ·{' '}
                {move.level === 2
                  ? '演示一步'
                  : move.level === 1
                    ? '试试这个方法'
                    : (draft.need ?? labels[move.status])}
              </Txt>
              <Txt testID="local-prompt" selectable>
                {move.prompt}
              </Txt>
              {move.pair && move.pair.start + 2 < move.pair.total && (
                <Row>
                  <Button
                    kind="link"
                    label={'核对第 ' + (move.pair.start + 2) + '、' + (move.pair.start + 3) + ' 步'}
                    onPress={() => onChange(checkNextPair(task, draft))}
                  />
                </Row>
              )}
              {move.status !== 'complete' &&
                (move.level < 2 ? (
                  <Row wrap style={{ justifyContent: 'space-between' }}>
                    <Sub>{hasText ? '可在上方改答' : '试着写一步'}</Sub>
                    <Button
                      kind="link"
                      label={move.level === 0 ? '再给个提示' : '演示一步'}
                      onPress={() => guide()}
                    />
                  </Row>
                ) : (
                  <Sub>
                    {steps.length ? '在上方补写一步，或展开解析对照。' : '把条件补全，再试着写一步。'}
                  </Sub>
                ))}
            </View>
          )}
          {choosing && (
            <Stack gap={8}>
              <Txt weight="600" size={15}>
                你最想先弄清什么？
              </Txt>
              <Row wrap gap={6}>
                {needs.map((item) => (
                  <Chip
                    key={item}
                    label={item}
                    active={draft.need === item}
                    onPress={() => guide(item)}
                  />
                ))}
              </Row>
            </Stack>
          )}
          <Row wrap style={{ justifyContent: 'space-between' }}>
            <Button
              kind="link"
              label={choosing ? '返回作答' : '选择卡点'}
              onPress={() => {
                Keyboard.dismiss();
                setChoosing(!choosing);
              }}
              disabled={busy}
            />
            {hasAttempt(draft.text) && !choosing && (!!steps.length || !revision) && (
              <Button
                kind="link"
                label={steps.length ? '分步对照' : '保留这版再改'}
                disabled={busy}
                onPress={() => {
                  Keyboard.dismiss();
                  showBefore(false);
                  onChange(steps.length ? startReview(draft) : reviseStep(draft));
                }}
              />
            )}
          </Row>
          {(task.topic === '自测' || task.topic === 'AI 新题') && draft.submitted && (
            <Sub>
              {draft.submitted === 'beforeHelp'
                ? '首次检查前没有看本题提示或解析。'
                : '首次检查前看过本题提示或解析。'}
              再说说变化的条件影响了哪一步。
            </Sub>
          )}
        </>
      )}
      {!task.problem ? (
        <>
          <Line />
          <Sub>本地提示仅供核对。草稿退出后清除，发送给 AI 前会请你确认。</Sub>
        </>
      ) : null}
    </>
  );
}
