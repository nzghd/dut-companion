import ArrowRight from 'lucide-react-native/icons/arrow-right';
import { SendSheet } from './SendSheet';
import { workedSolutions } from '../catalog/original';
import { useSingleColumn } from '../../ui';
import { useEffect, useState } from 'react';
import { PracticePad } from './PracticePad';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import { useNav } from '../../runtime';
import {
  Panel,
  Section,
  Message,
  Button,
  Txt,
  Sub,
  Stack,
  Line,
  Segment,
  Row,
  Tag,
  useColors,
} from '../../ui';
import { type Exercise } from '../catalog/subjects';
import { useTutorRequest } from './useTutorRequest';
import { actions, type Action } from './protocol';
import { afterFeedback, localVariation, type PracticeTopic, type Draft } from './teaching';

export function ExercisePanel({
  exercise,
  id,
  onChangeQuestion,
}: {
  id: string;
  exercise: Exercise;
  onChangeQuestion: () => void;
}) {
  const nav = useNav(),
    c = useColors();
  const [topic, setTopic] = useState<PracticeTopic>('例题'),
    [solution, showSolution] = useState(false);
  const [answers, setAnswers] = useState<Partial<Record<PracticeTopic, Draft>>>({});
  const [variant, setVariant] = useState(''),
    [reply, setReply] = useState('');
  const draft = answers[topic] ?? { text: '' };
  const move = draft.move;
  const local = topic !== 'AI 新题';
  const another = localVariation(id);
  const tabs: PracticeTopic[] = ['例题', '自测'];
  if (another) tabs.push('变式');
  if (variant) tabs.push('AI 新题');
  const question =
    topic === '例题'
      ? exercise.question
      : topic === '自测'
        ? exercise.check
        : topic === '变式'
          ? another!.question
          : variant;
  const answer =
    topic === '例题' ? exercise.solution : topic === '变式' ? another!.solution : exercise.answer;
  const next = topic === '自测' && another ? '变式' : topic === '自测' ? '例题' : '自测';
  const table = topic === '例题' ? workedSolutions[id] : undefined;
  const narrow = useSingleColumn();
  const {
    active,
    review: reviewAttempt,
    reset: collapse,
    busy,
    error,
    confirmation,
  } = useTutorRequest((record, text) => {
    if (record.action === '换题练习') {
      setVariant(text);
      setTopic('AI 新题');
      onChangeQuestion();
      setAnswers((a) => ({ ...a, 'AI 新题': undefined }));
      showSolution(false);
    } else {
      setReply(text);
      setAnswers((a) => ({ ...a, [topic]: afterFeedback(a[topic] ?? { text: '' }, record.action) }));
    }
  });
  useEffect(() => {
    setReply('');
    setVariant('');
    setTopic((t) => (t === 'AI 新题' ? '例题' : t));
    setAnswers((a) => ({ ...a, 'AI 新题': undefined }));
  }, [active]);
  function changeTopic(t: PracticeTopic) {
    if (topic === t) return;
    collapse();
    setTopic(t);
    onChangeQuestion();
    showSolution(false);
    setReply('');
  }
  function updateDraft(value: Draft) {
    collapse();
    if (value.text !== draft.text || value.need !== draft.need) setReply('');
    setAnswers((a) => ({ ...a, [topic]: value }));
  }
  function review(action: Action) {
    setReply('');
    reviewAttempt({
      id,
      topic: topic === 'AI 新题' ? '变式' : topic,
      action,
      answer: draft.text,
      variation: question,
      need: draft.need,
    });
  }
  return (
    <>
      <Segment items={tabs} value={topic} onChange={changeTopic} />
      <Panel>
        {topic === '自测' && (
          <Stack gap={5}>
            <Sub>原题条件</Sub>
            <Sub>{exercise.question}</Sub>
            <Line />
          </Stack>
        )}

        {!local && (
          <Sub warn>
            AI 变式 · {active?.model}。请核验条件是否齐全、能否独立求解。此题没有本地标准答案。
          </Sub>
        )}
        <Txt size={16} selectable>
          {question}
        </Txt>
        <Line />
        <PracticePad
          key={topic}
          draft={draft}
          busy={busy}
          onChange={(value) => {
            if (value.review) showSolution(false);
            updateDraft(value);
          }}
          task={
            topic === 'AI 新题' ? { problem: { question, unverified: true }, topic } : { id, topic }
          }
          reference={local ? answer : undefined}
        />
        {local && (
          <>
            <Line />
            <Row wrap style={{ justifyContent: 'space-between' }}>
              <Button
                label={
                  solution
                    ? '收起解析'
                    : topic === '例题'
                      ? '查看例题解析'
                      : topic === '自测'
                        ? '核对自测答案'
                        : '查看变式解析'
                }
                kind="link"
                icon={solution ? ChevronUp : ChevronDown}
                onPress={() => {
                  if (!solution) updateDraft({ ...draft, review: undefined, sawHelp: true });
                  showSolution(!solution);
                }}
              />
            </Row>
            {solution && (
              <Stack gap={15}>
                {table ? (
                  <>
                    <Txt size={15} tone="muted" selectable>
                      {table.method}
                    </Txt>
                    <Stack gap={10} style={{ backgroundColor: c.soft, borderRadius: 13, padding: 13 }}>
                      {table.values.map(([key, val]) => (
                        <Row
                          key={key}
                          gap={4}
                          style={
                            narrow ? { alignItems: 'flex-start', flexDirection: 'column' } : undefined
                          }
                        >
                          <Txt
                            size={14}
                            tone="accent"
                            weight="600"
                            style={{ width: narrow ? undefined : 72 }}
                          >
                            {key}
                          </Txt>
                          <Txt size={14} selectable style={narrow ? undefined : { flex: 1 }}>
                            {val}
                          </Txt>
                        </Row>
                      ))}
                    </Stack>
                    <Txt tone="teal" size={16} weight="600" selectable>
                      {table.summary}
                    </Txt>
                  </>
                ) : (
                  <>
                    <Sub>{exercise.concept}</Sub>
                    <Txt selectable>{answer}</Txt>
                  </>
                )}
              </Stack>
            )}
          </>
        )}
        <Row wrap style={{ justifyContent: 'space-between' }}>
          <Button label="跳过本题" kind="link" onPress={() => nav.goBack()} />
          <Button
            label={next === '变式' ? '做一道变式' : next === '例题' ? '回看例题' : '继续做自测'}
            kind={move?.status === 'complete' ? 'primary' : 'soft'}
            icon={narrow ? undefined : ArrowRight}
            onPress={() => changeTopic(next)}
          />
        </Row>
      </Panel>
      <Section
        title="AI 辅导"
        action={active ? '设置' : '去设置'}
        onPress={() => nav.push('TutorSettings')}
      >
        {!active ? (
          <Panel>
            <Txt weight="600">已关闭 · 不影响离线练习</Txt>
            <Sub>
              接入自己的 API 后，可获取提示、检查思路或生成变式。发送前会请你确认，服务商可能收费。
            </Sub>
          </Panel>
        ) : (
          <Panel>
            <Row wrap>
              <Tag>{active.label}</Tag>
              <Sub>{active.model}</Sub>
            </Row>
            {confirmation ? (
              <SendSheet {...confirmation} />
            ) : (
              <>
                <Sub>每次先预览。原作答、预测、改答理由和本地解析都不会附带。</Sub>
                {draft.need && <Sub>提示和检查会按你选的「{draft.need}」来提问。</Sub>}
                <Row wrap gap={6}>
                  {actions.map((action) => (
                    <Button key={action} kind="soft" label={action} onPress={() => review(action)} />
                  ))}
                </Row>
              </>
            )}
            {!!error && <Message warn>{error}</Message>}
            {!!reply && (
              <Stack>
                <Line />
                <Txt weight="600">AI 反馈 · {active.model}</Txt>
                <Txt selectable>{reply}</Txt>
                <Sub>模型生成，非校方答案。请对照题干条件、演算和教材核验。</Sub>
              </Stack>
            )}
          </Panel>
        )}
      </Section>
    </>
  );
}
