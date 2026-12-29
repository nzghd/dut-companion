import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Keyboard, Modal, View, type ScrollView } from 'react-native';
import BookOpen from 'lucide-react-native/icons/book-open';
import {
  Button,
  Field,
  Line,
  Message,
  Page,
  Panel,
  Row,
  Stack,
  Sub,
  Txt,
  useColors,
} from '../../../ui';
import { answerLimit, questionLimit, type PublicConfig, type StudyGoal } from '../protocol';
import { tutor, tutorAvailable } from '../session';
import { TutorSetup } from '../Settings';
import { SendSheet } from '../SendSheet';
import { ScratchSession, type LinkedPractice } from '../ScratchPractice';
import { useTutorRequest } from '../useTutorRequest';
import { Evidence, SourceText } from './Evidence';
import type { Excerpt } from './material';

export type StudyDraft = { selected: readonly Excerpt[]; focus: string; answer: string };
type Reply = { text: string; model: string; goal: StudyGoal; question?: string };
export function ReadAlong({
  draft,
  update,
  edit,
  pause,
  exit,
  direct,
  backRef,
}: {
  direct: boolean;
  backRef: React.Ref<() => void>;
  draft: StudyDraft;
  update: (value: StudyDraft) => void;
  edit: () => void;
  pause: () => void;
  exit: () => void;
}) {
  const { selected, answer, focus } = draft;
  const combined = selected.map((item) => item.text).join('\n');
  const [hidden, hide] = useState(false);
  const [revealed, reveal] = useState(false);
  const [linked, practice] = useState<LinkedPractice | undefined>(() =>
    direct ? { selected, question: combined } : undefined,
  );
  const [reply, respond] = useState<Reply>();
  const [setup, configure] = useState(false);
  const [enabled, enable] = useState<PublicConfig>();
  const [revision, revise] = useState<{ before: string; cue?: string }>();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const responseTop = useRef(0),
    answerTop = useRef(0);
  const c = useColors();
  const request = useTutorRequest((record, text) => {
    const question =
      record.goal === '根据资料出题' ? /^新题[：:]\s*([\s\S]+)$/u.exec(text)?.[1]?.trim() : undefined;
    respond({ text, model: record.target.model, goal: record.goal!, question });
    scroll.current?.scrollTo({ y: responseTop.current, animated: false });
  });
  const { active, reset, confirmation, review } = request;
  const opened = !!active && active === enabled;
  useEffect(() => {
    respond(undefined);
    revise(undefined);
  }, [active]);
  function change(value: StudyDraft) {
    reset();
    respond(undefined);
    update(value);
  }
  function closeSetup() {
    Keyboard.dismiss();
    configure(false);
    enable(tutor.current());
  }
  function move(action: () => void) {
    Keyboard.dismiss();
    reset();
    action();
  }
  function back() {
    if (confirmation) confirmation.onCancel();
    else if (setup) closeSetup();
    else if (linked) practice(undefined);
    else move(edit);
  }
  useImperativeHandle(backRef, () => back);
  function ask(goal: StudyGoal, sendAnswer = false) {
    review({
      source: 'study',
      topic: '我的资料',
      goal,
      excerpts: selected.map((item) => item.text),
      question: focus,
      answer: sendAnswer ? answer : '',
    });
  }
  function start(question: string, model?: string) {
    move(() => practice({ selected, question, model }));
  }
  function rewrite() {
    revise({ before: answer, cue: reply?.goal === '核对理解' ? reply.text : undefined });
    change({ ...draft, answer: '' });
    hide(true);
    reveal(false);
    scroll.current?.scrollTo({ y: answerTop.current, animated: false });
  }
  const short = combined.length <= questionLimit;
  return (
    <>
      <Page
        title="本次学习"
        testID="study-read"
        scrollRef={scroll}
        onBack={back}
        right={<Button label="稍后继续" kind="link" onPress={() => move(pause)} />}
      >
        <Panel>
          <Row wrap style={{ justifyContent: 'space-between' }}>
            <Row>
              <BookOpen size={19} color={c.accent} />
              <Txt weight="700">本次选段 · {selected.length}</Txt>
            </Row>
            <Button kind="link" label="调整选段" onPress={() => move(edit)} />
          </Row>
          {!hidden ? (
            <SourceText selected={selected} />
          ) : (
            <Sub>已遮住原文。用自己的话写出关键条件、结论和理由。</Sub>
          )}
          <Row wrap>
            <Button
              grow
              label={hidden ? '看原文核对' : '遮住原文回忆'}
              kind="soft"
              onPress={() => {
                if (hidden && answer.trim()) reveal(true);
                else reveal(false);
                hide(!hidden);
              }}
            />
            {short && <Button grow label="用选段做题" kind="border" onPress={() => start(combined)} />}
          </Row>
          {!short && <Sub>要直接当题干练习，请先将选段缩短到 {questionLimit} 字以内。</Sub>}
        </Panel>
        <View
          onLayout={(e) => {
            answerTop.current = e.nativeEvent.layout.y;
          }}
        >
          <Panel>
            <Txt weight="700" size={18}>
              {revision ? '再用自己的话说一次' : '先试着讲给自己听'}
            </Txt>
            <Field
              label="想弄懂的问题（选填）"
              placeholder="这条结论在什么条件下才成立？"
              multiline
              value={focus}
              onChangeText={(text) => {
                revise(undefined);
                change({ ...draft, focus: text });
              }}
              maxLength={questionLimit}
              spellCheck={false}
              autoComplete="off"
              style={{ backgroundColor: c.bg, textAlignVertical: 'top' }}
            />
            {revision && (
              <Stack gap={6}>
                <Sub selectable>上一稿 · {revision.before}</Sub>
                {revision.cue && <Sub selectable>上次的 AI 反馈 · {revision.cue}</Sub>}
                <Button
                  label="恢复上一稿"
                  kind="link"
                  onPress={() => {
                    change({ ...draft, answer: revision.before });
                    revise(undefined);
                  }}
                />
              </Stack>
            )}
            <Field
              label="我的理解"
              multiline
              value={answer}
              onChangeText={(text) => change({ ...draft, answer: text })}
              placeholder="写下第一步，或者说说你卡在哪里"
              maxLength={answerLimit}
              spellCheck={false}
              autoComplete="off"
              style={{ minHeight: 95, textAlignVertical: 'top', backgroundColor: c.bg }}
            />
            {revealed && !!answer.trim() && (
              <Stack>
                <Sub>逐句对照原文。有没有漏掉一个条件？如果改变这个条件，结论还成立吗？</Sub>
                <Button label="再写一次" kind="soft" onPress={rewrite} />
              </Stack>
            )}
            <Sub>仅在当前练习室保留。退出或刷新会清空。稍后继续只保留选段、问题和理解。</Sub>
          </Panel>
        </View>
        {tutorAvailable ? (
          <View
            onLayout={(e) => {
              responseTop.current = e.nativeEvent.layout.y;
            }}
          >
            <Panel>
              <Row wrap style={{ justifyContent: 'space-between' }}>
                <Txt weight="700" size={18}>
                  用资料请教 AI
                </Txt>
                {opened && (
                  <Button label="辅导设置" kind="link" onPress={() => move(() => configure(true))} />
                )}
              </Row>
              {reply && opened && (
                <Stack
                  testID="study-result"
                  style={{ backgroundColor: c.soft, padding: 14, borderRadius: 13 }}
                >
                  <Txt size={14} weight="700" tone="softInk">
                    {reply.goal} · {reply.model} · 仅供参考
                  </Txt>
                  {reply.goal === '根据资料出题' && (
                    <Txt selectable testID="study-reply">
                      {reply.text}
                    </Txt>
                  )}
                  {reply.goal !== '根据资料出题' ? (
                    <Evidence
                      key={reply.text}
                      testID="study-reply"
                      reply={reply.text}
                      selected={selected}
                    />
                  ) : reply.question ? (
                    <>
                      <Sub>新题由 AI 拟定，请先核对条件。做完可以再带选段检查。</Sub>
                      <Button
                        label="独立做这道题"
                        onPress={() => start(reply.question!, reply.model)}
                      />
                    </>
                  ) : (
                    <Sub warn>没有收到格式完整的独立题目。请补充条件或调整选段。</Sub>
                  )}
                  {reply.goal === '核对理解' && !!answer.trim() && (
                    <Button label="按反馈改写" kind="border" onPress={rewrite} />
                  )}
                </Stack>
              )}
              {opened ? (
                <>
                  <Sub>每次先看发送内容。讲解和梳理只带选段和问题。核对时附上本次理解，不发旧稿。</Sub>
                  <Row wrap>
                    <Button grow label="讲解选段" kind="soft" onPress={() => ask('讲解选段')} />
                    <Button grow label="梳理重点" kind="soft" onPress={() => ask('梳理重点')} />
                  </Row>
                  <Row wrap>
                    <Button grow label="核对理解" onPress={() => ask('核对理解', true)} />
                    <Button
                      grow
                      label="根据资料出题"
                      kind="border"
                      onPress={() => ask('根据资料出题')}
                    />
                  </Row>
                  {!!answer.trim() && (
                    <Button
                      label="附上我的理解，针对卡点出题"
                      kind="soft"
                      onPress={() => ask('根据资料出题', true)}
                    />
                  )}
                  {!!request.error && <Message warn>{request.error}</Message>}
                  <Sub>
                    确认后发给 {active.label} · {active.model}，可能收费。
                  </Sub>
                  <Button
                    label="收起 AI 辅导"
                    kind="link"
                    onPress={() => move(() => enable(undefined))}
                  />
                </>
              ) : (
                <>
                  <Sub>
                    可讲解、梳理重点、找第一处卡点，或出一道新题。使用自己的 API，逐次预览和确认。
                  </Sub>
                  <Button
                    label="请 AI 辅导"
                    onPress={() => move(() => (active ? enable(active) : configure(true)))}
                  />
                </>
              )}
            </Panel>
          </View>
        ) : (
          <Sub>此离线版只在本机学习。可以遮住原文回忆、改答和换条件自测，不能使用联网 AI。</Sub>
        )}
        <Line />
        <Button label="清空本次学习" kind="link" onPress={() => move(exit)} />
      </Page>
      {confirmation && <SendSheet {...confirmation} />}
      {setup && (
        <Modal visible animationType="slide" onRequestClose={closeSetup}>
          <TutorSetup onClose={closeSetup} />
        </Modal>
      )}
      {linked && <ScratchSession linked={linked} exit={() => practice(undefined)} />}
    </>
  );
}
