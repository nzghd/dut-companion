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
        <Txt tone="accent" weight="600">
          {local ? topic : 'AI 变式 · 请自行核验'}
        </Txt>
        <Txt size={17} selectable>
          {question}
        </Txt>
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
        {local && (
          <>
            <Button
              label={solution ? '收起解析' : topic === '例题' ? '查看例题解析' : '核对自测答案'}
              kind="soft"
              icon={solution ? ChevronUp : ChevronDown}
              onPress={() => showSolution(!solution)}
            />
            {solution && (
              <Stack>
                <Sub>{exercise.concept}</Sub>
                <Txt selectable>{answer}</Txt>
                {topic === '例题' && (
                  <Button label="继续做自测" kind="link" onPress={() => changeTopic('自测')} />
                )}
              </Stack>
            )}
          </>
        )}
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
              <Stack>
                <Txt size={17} weight="600">
                  {busy ? '正在等待回复' : '发送前确认'}
                </Txt>
                <Sub selectable>{preview.target.endpoint}</Sub>
                <Line />
                <Txt weight="600">
                  {preview.action} · {preview.topic}
                </Txt>
                <Txt selectable>{preview.question}</Txt>
                <Txt weight="600">本次作答</Txt>
                <Txt selectable>{preview.answer || '未填写，不发送作答'}</Txt>
                <Sub>{preview.instruction}</Sub>
                <Sub warn>
                  将用你的密钥向上方地址发送本次内容与模型参数，可能产生费用。请移除个人信息。取消等待无法撤回已发出的请求。
                </Sub>
                {busy ? (
                  <Button
                    kind="border"
                    label="停止等待"
                    onPress={() => {
                      collapse();
                      setError('已停止等待，请在服务商核对用量。');
                    }}
                  />
                ) : (
                  <>
                    <Button label="确认发送一次" onPress={() => void confirm()} />
                    <Button kind="border" label="取消发送" onPress={collapse} />
                  </>
                )}
              </Stack>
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
