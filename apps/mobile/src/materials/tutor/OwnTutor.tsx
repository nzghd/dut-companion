import { View } from 'react-native';
import { Button, Line, Message, Row, Stack, Sub, Txt, useColors } from '../../ui';
import type { Excerpt } from './study/material';
import { Evidence } from './study/Evidence';
import { SendSheet } from './SendSheet';
import { hintSteps, type Action, type OwnTopic } from './protocol';
import { hasAttempt, type Need } from './scaffold';
import type { Draft, Feedback } from './teaching';
import type { useTutorRequest } from './useTutorRequest';

export function OwnTutor({
  tab,
  question,
  draft,
  feedback,
  suggestion,
  hasGenerated,
  selected,
  cited,
  request,
  open,
  onOpen,
  onClose,
  onSetup,
  onRevise,
}: {
  tab: OwnTopic;
  question: string;
  draft: Draft;
  feedback?: Feedback;
  suggestion?: Need;
  hasGenerated: boolean;
  selected?: readonly Excerpt[];
  cited?: boolean;
  request: ReturnType<typeof useTutorRequest>;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSetup: () => void;
  onRevise: () => void;
}) {
  const c = useColors();
  const { active, confirmation, error, review } = request;
  const hintStep = hintSteps[feedback?.hintStep ? hintSteps.indexOf(feedback.hintStep) + 1 : 0];
  function ask(action: Action, need = draft.need) {
    // Never spread a sheet or draft here. The original, revision, reference, prediction,
    // prior feedback and the learner's private notes stay out of both messages.
    review({
      source: 'own',
      topic: tab,
      question,
      answer: draft.text,
      need,
      action,
      ...(action === '提示一步' ? { hintStep } : {}),
    });
  }
  function askWith(goal: '带选段检查' | '带选段提示') {
    if (!selected) return;
    review({
      source: 'study',
      topic: tab,
      goal,
      question,
      answer: draft.text,
      excerpts: selected.map((s) => s.text),
      ...(goal === '带选段提示' ? { hintStep } : {}),
    });
  }
  if (!open || !active)
    return (
      <>
        <Line />
        <Button kind="border" label="请 AI 辅导" onPress={onOpen} />
        <Sub>
          {active
            ? '按需检查思路、给提示或出新题。点开不会发送。'
            : '可用自己的 API 找卡点或出新题。设置时不会发送题目。'}
        </Sub>
      </>
    );
  return (
    <>
      <Line />
      <Stack gap={8}>
        <Row wrap style={{ justifyContent: 'space-between' }}>
          <Txt weight="700">AI 辅导</Txt>
          <Button kind="link" label="辅导设置" onPress={onSetup} />
        </Row>
        <Sub>
          {tab === '自测' ? '请把自测条件写全，不附带原题。' : ''}
          仅发送预览中的本题内容。参考解析、旧稿、预测和改答理由留在本页。
        </Sub>
        {draft.need && <Sub>这次围绕「{draft.need}」来练。</Sub>}
        {feedback && (
          <View
            accessibilityLiveRegion="polite"
            testID="own-feedback"
            style={{ backgroundColor: c.soft, borderRadius: 13, padding: 14, gap: 8 }}
          >
            <Txt tone="softInk" size={14} weight="700">
              AI 反馈 · {active.model}
            </Txt>
            {cited && selected ? (
              <Evidence testID="own-reply" reply={feedback.text} selected={selected} />
            ) : (
              <Txt selectable testID="own-reply">
                {feedback.text}
              </Txt>
            )}
            <Sub>模型可能出错，请用题目条件或可靠资料核对。</Sub>
            {hasAttempt(draft.text) && <Button kind="border" label="按反馈改答" onPress={onRevise} />}
          </View>
        )}
        {suggestion && !draft.need && (
          <Stack gap={4}>
            <Sub>AI 建议的练习方向，不会附带之前的对话。</Sub>
            <Button
              label={'针对「' + suggestion + '」换题'}
              kind="border"
              onPress={() => ask('换题练习', suggestion)}
            />
          </Stack>
        )}
        {confirmation && (
          <SendSheet
            {...confirmation}
            replacesPractice={hasGenerated && confirmation.preview.action === '换题练习'}
          />
        )}
        <Row wrap gap={6}>
          <Button
            label="检查思路"
            kind={draft.text.trim() ? 'primary' : 'soft'}
            onPress={() => ask('检查思路')}
          />
          {hintStep && (
            <Button
              label={hintStep}
              kind={draft.text.trim() ? 'soft' : 'primary'}
              onPress={() => ask('提示一步')}
            />
          )}
          <Button label="换题练习" kind="soft" onPress={() => ask('换题练习')} />
        </Row>
        {selected && (
          <Stack gap={6}>
            <Sub>上面的操作只发本题。需要核对资料时，单独选择附带这 {selected.length} 段文字。</Sub>
            <Row wrap>
              <Button label="带选段检查" kind="border" onPress={() => askWith('带选段检查')} />
              {hintStep && (
                <Button
                  label={hintStep === '提示一步' ? '带选段提示' : '带选段' + hintStep}
                  kind="border"
                  onPress={() => askWith('带选段提示')}
                />
              )}
            </Row>
          </Stack>
        )}
        {!!error && <Message warn>{error}</Message>}
        <Sub>
          确认后发给{active.label}
          {feedback ? '' : ' · ' + active.model}，可能收费。
        </Sub>
        <Row>
          <Button kind="link" label="收起 AI 辅导" onPress={onClose} />
        </Row>
      </Stack>
    </>
  );
}
