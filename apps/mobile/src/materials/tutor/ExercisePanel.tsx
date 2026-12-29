import ArrowRight from 'lucide-react-native/icons/arrow-right';
import { SendSheet } from './SendSheet';
import { workedSolutions } from '../catalog/original';
import { useSingleColumn } from '../../ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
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
  Field,
  Row,
  Tag,
  useColors,
} from '../../ui';
import { type Exercise } from '../catalog/subjects';
import { tutor, useTutor } from './session';
import { actions, answerLimit, type Action, type Topic, type Preview } from './protocol';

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
    c = useColors(),
    active = useTutor();
  const [topic, setTopic] = useState<Topic>('例题'),
    [solution, showSolution] = useState(false);
  const [answers, setAnswers] = useState<Record<Topic, string>>({ 例题: '', 自测: '', 变式: '' });
  const [variant, setVariant] = useState(''),
    [reply, setReply] = useState(''),
    [error, setError] = useState('');
  const [preview, setPreview] = useState<Preview>(),
    [busy, setBusy] = useState(false);
  const inFlight = useRef<Preview | undefined>(undefined);
  const draft = answers[topic];
  const local = topic !== '变式';
  const question = topic === '例题' ? exercise.question : topic === '自测' ? exercise.check : variant;
  const answer = topic === '例题' ? exercise.solution : exercise.answer;
  const table = topic === '例题' ? workedSolutions[id] : undefined;
  const narrow = useSingleColumn();
  const collapse = useCallback(() => {
    if (inFlight.current) {
      tutor.cancel(inFlight.current);
      inFlight.current = undefined;
    }
    setBusy(false);
    setPreview(undefined);
    setError('');
  }, []);
  useFocusEffect(useCallback(() => () => collapse(), [collapse]));
  useEffect(() => {
    collapse();
    setReply('');
    setVariant('');
    setTopic((t) => (t === '变式' ? '例题' : t));
    setAnswers((a) => ({ ...a, 变式: '' }));
  }, [active, collapse]);
  useEffect(
    () => () => {
      if (preview) tutor.discard(preview);
    },
    [preview],
  );
  function changeTopic(t: Topic) {
    if (topic === t || busy) return;
    collapse();
    setTopic(t);
    onChangeQuestion();
    showSolution(false);
    setReply('');
  }
  function review(action: Action) {
    Keyboard.dismiss();
    setError('');
    setReply('');
    const result = tutor.review({ id, topic, action, answer: draft, variation: variant });
    if (typeof result === 'string') {
      setError(result);
      return;
    }
    setPreview(result);
  }
  async function confirm() {
    if (inFlight.current || !preview) return;
    const record = preview;
    inFlight.current = record;
    setBusy(true);
    setError('');
    const result = await tutor.confirm(record);
    if (inFlight.current !== record) return;
    inFlight.current = undefined;
    setBusy(false);
    setPreview(undefined);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (record.action === '换题练习') {
      setVariant(result.text);
      setTopic('变式');
      onChangeQuestion();
      setAnswers((a) => ({ ...a, 变式: '' }));
      showSolution(false);
    } else setReply(result.text);
  }
  return (
    <>
      <Segment
        items={variant ? (['例题', '自测', '变式'] as const) : (['例题', '自测'] as const)}
        value={topic}
        onChange={changeTopic}
      />
      <Panel>
        {topic === '自测' && (
          <Stack gap={5}>
            <Sub>原题条件</Sub>
            <Sub>{exercise.question}</Sub>
            <Line />
          </Stack>
        )}

        <Row>
          <Tag>{local ? topic : 'AI 变式 · 请自行核验'}</Tag>
        </Row>
        <Txt size={16} selectable>
          {question}
        </Txt>
        {local && (
          <>
            <Line />
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt weight="700">答案要点</Txt>
              <Button
                label={solution ? '收起解析' : topic === '例题' ? '查看例题解析' : '核对自测答案'}
                kind="link"
                icon={solution ? ChevronUp : ChevronDown}
                onPress={() => showSolution(!solution)}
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
                {topic === '例题' && (
                  <Button
                    label="继续做自测"
                    kind="soft"
                    icon={ArrowRight}
                    onPress={() => changeTopic('自测')}
                  />
                )}
              </Stack>
            )}
          </>
        )}
      </Panel>
      <Panel>
        <Field
          label="我的作答"
          placeholder="写下你的步骤，也可以先在纸上算"
          multiline
          value={draft}
          maxLength={answerLimit}
          style={{ minHeight: 88, textAlignVertical: 'top', backgroundColor: c.bg }}
          onChangeText={(value) => {
            collapse();
            setAnswers((a) => ({ ...a, [topic]: value }));
            setReply('');
          }}
          editable={!busy}
          autoComplete="off"
        />
        <Sub>作答仅在本页保留，离开练习后清除。</Sub>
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
            {preview && preview.target === active ? (
              <SendSheet
                preview={preview}
                busy={busy}
                onCancel={() => {
                  collapse();
                  if (busy) setError('已停止等待，请在服务商核对用量。');
                }}
                onConfirm={() => void confirm()}
              />
            ) : (
              <>
                <Sub>每次先预览，再由你决定是否发送。本次不会附带之前的对话或本地答案。</Sub>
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
                <Txt weight="600">AI 反馈</Txt>
                <Txt selectable>{reply}</Txt>
                <Sub>AI 可能出错，请对照原理、例题解析或教材核对。</Sub>
              </Stack>
            )}
          </Panel>
        )}
      </Section>
    </>
  );
}
