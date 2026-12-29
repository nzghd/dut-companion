import { useEffect, useRef, useState } from 'react';
import { Keyboard, Modal, View, type ScrollView } from 'react-native';
import Pencil from 'lucide-react-native/icons/pencil';
import { Button, Field, Line, Page, Panel, Row, Segment, Stack, Sub, Txt, useColors } from '../../ui';
import { PracticePad } from './PracticePad';
import { afterFeedback, reviseStep, teacherFeedback, type Feedback, type Draft } from './teaching';
import { ownTopics, questionLimit, type OwnTopic, type PublicConfig } from './protocol';
import { tutor, tutorAvailable } from './session';
import { TutorSetup } from './Settings';
import { useTutorRequest } from './useTutorRequest';
import { OwnTutor } from './OwnTutor';
import type { Excerpt } from './study/material';
import { SourceText } from './study/Evidence';
export type LinkedPractice = { question: string; model?: string; selected: readonly Excerpt[] };

type Sheet = {
  question: string;
  reference: string;
  draft: Draft;
  feedback?: Feedback;
  cited?: boolean;
  revisionCue?: Feedback;
  generation?: number;
  model?: string;
  original?: string;
};
type Sheets = Partial<Record<OwnTopic, Sheet>>;

function EditQuestion({
  original,
  existing,
  seed,
  onStart,
  onCancel,
}: {
  original?: string;
  existing?: Sheet;
  seed?: string;
  onStart: (sheet: Sheet) => void;
  onCancel: () => void;
}) {
  const [question, setQuestion] = useState(existing?.question ?? original ?? seed ?? '');
  const [reference, setReference] = useState(existing?.reference ?? '');
  const [adding, addReference] = useState(!!existing?.reference);
  const colors = useColors();
  const unchanged =
    original !== undefined && original.normalize('NFKC').trim() === question.normalize('NFKC').trim();
  const style = { backgroundColor: colors.bg, minHeight: 104, textAlignVertical: 'top' as const };
  return (
    <Panel>
      <Txt size={18} weight="700">
        {existing ? '修改题目' : original ? '改一个条件，再试一次' : seed ? '核对题干' : '带一道题来'}
      </Txt>
      <Sub>
        {existing
          ? '修改后保留当前作答，重新开始提示和对照。'
          : original
            ? '只带入了原题题干。请在自测题中写全条件，AI 不会附带原题。'
            : seed
              ? '请修正识别错误，去掉姓名、答案和无关内容，再开始作答。'
              : '无需选择课程。可以写计算题、材料题，也可以写下一个想弄清的问题。'}
      </Sub>
      <Field
        label={original ? '自测题目' : '题目'}
        placeholder="写下题干和要解决的问题"
        value={question}
        onChangeText={setQuestion}
        multiline
        style={style}
        maxLength={questionLimit}
        autoComplete="off"
        spellCheck={false}
      />
      <Row>
        <Button
          label={adding ? '不带参考解析' : '添加参考解析（选填）'}
          kind="link"
          onPress={() => addReference(!adding)}
        />
      </Row>
      {adding && (
        <Stack gap={6}>
          <Field
            label="参考解析"
            value={reference}
            onChangeText={setReference}
            multiline
            style={style}
            maxLength={2400}
            placeholder="每行写一步，练习时可以逐步揭开"
            autoComplete="off"
            spellCheck={false}
          />
          <Sub>仅供本页分步对照，不发给 AI。请自行核对来源。</Sub>
        </Stack>
      )}
      <Button
        label={existing ? '保存题目' : original ? '开始自测' : '开始练习'}
        disabled={!question.trim() || unchanged}
        onPress={() => {
          Keyboard.dismiss();
          onStart({
            question: question.trim(),
            reference: adding ? reference.trim() : '',
            original,
            draft: { text: existing?.draft.text ?? '', sawHelp: existing?.draft.sawHelp },
          });
        }}
      />
      {(existing || original) && (
        <Button kind="link" label={existing ? '放弃修改' : '回到原题'} onPress={onCancel} />
      )}
    </Panel>
  );
}

export function ScratchSession({ exit, linked }: { exit: () => void; linked?: LinkedPractice }) {
  const [showSource, show] = useState(false);
  const [tab, setTab] = useState<OwnTopic>('原题');
  const [sheets, setSheets] = useState<Sheets>(() =>
    linked?.model
      ? { 原题: { question: linked.question, reference: '', draft: { text: '' }, model: linked.model } }
      : {},
  );
  const [expanded, expand] = useState(false);
  const [editing, setEditing] = useState(false);
  const [setup, setSetup] = useState(false);
  const [opened, setOpened] = useState<PublicConfig>();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const answerTop = useRef(0);
  const sheet = sheets[tab];
  const original = tab === '自测' ? (sheet?.original ?? sheets.原题?.question) : undefined;
  const tabs = ownTopics.filter((key) => !!sheets[key]);
  const request = useTutorRequest((record, text) => {
    if (!sheet) return;
    if (record.action === '换题练习') {
      setSheets((prev) => ({
        ...prev,
        'AI 新题': {
          question: text,
          model: record.target.model,
          generation: (prev['AI 新题']?.generation ?? 0) + 1,
          reference: '',
          draft: { text: '' },
        },
      }));
      switchTo('AI 新题');
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    } else {
      save({
        ...sheet,
        cited: record.source === 'study',
        feedback: teacherFeedback(text, record.action, record.hintStep),
        draft: afterFeedback(sheet.draft, record.action),
      });
    }
  });
  const { active, reset } = request;

  // A changed or closed configuration can never inherit a prior opt-in or reply.
  // Keep the learner's work, including an already received exercise, for local use.
  useEffect(() => {
    setSheets((prev) => {
      const next = { ...prev };
      for (const key of ownTopics) {
        const item = prev[key];
        if (item && (item.feedback || item.revisionCue))
          next[key] = { ...item, feedback: undefined, revisionCue: undefined };
      }
      return next;
    });
  }, [active]);

  function switchTo(value: OwnTopic) {
    Keyboard.dismiss();
    reset();
    setOpened(undefined);
    setEditing(false);
    expand(false);
    show(false);
    setTab(value);
  }
  function save(value: Sheet) {
    reset();
    setEditing(false);
    setSheets((prev) => ({ ...prev, [tab]: value }));
  }
  function updateDraft(draft: Draft) {
    if (!sheet) return;
    if (draft.review) expand(false);
    const changed = draft.text !== sheet.draft.text || draft.need !== sheet.draft.need;
    save({
      ...sheet,
      draft,
      feedback: changed ? undefined : sheet.feedback,
      revisionCue:
        draft.revision?.before === sheet.draft.revision?.before ? sheet.revisionCue : undefined,
    });
  }
  function configure() {
    Keyboard.dismiss();
    reset();
    setSetup(true);
  }
  function closeSetup() {
    Keyboard.dismiss();
    setSetup(false);
    setOpened(tutor.current());
  }
  function finish() {
    reset();
    exit();
  }
  function back() {
    // During a nested sheet's opening animation, Escape may reach the parent
    // first. Never discard the exercise while a child interaction is open.
    if (request.confirmation) request.confirmation.onCancel();
    else if (setup) closeSetup();
    else if (editing) setEditing(false);
    else if (!sheet && tab === '自测') switchTo('原题');
    else finish();
  }
  return (
    <Modal visible onRequestClose={back} animationType="slide">
      <Page
        key={tab + (sheet && !editing ? '作答' : '出题')}
        scrollRef={scrollRef}
        title="用自己的题练"
        onBack={back}
        testID="scratch-practice"
      >
        <Sub>
          {tutorAvailable
            ? '默认在本机练习。请 AI 帮忙时，每次先预览再确认。'
            : '离线预览仅支持本地练习，不能调用 AI。'}
          退出后清空题目和作答。
        </Sub>
        {!sheet || editing ? (
          <EditQuestion
            seed={tab === '原题' ? linked?.question : undefined}
            existing={sheet}
            original={original}
            onStart={save}
            onCancel={() => (editing ? setEditing(false) : switchTo('原题'))}
          />
        ) : (
          <>
            {tabs.length > 1 && <Segment items={tabs} value={tab} onChange={switchTo} />}
            <Panel>
              {original && (
                <Stack gap={4}>
                  <Sub>原题条件</Sub>
                  <Sub>{original}</Sub>
                  <Line />
                </Stack>
              )}
              {sheet.model && (
                <Sub warn>
                  AI 新题 · {sheet.model}。请先检查条件是否齐全，能否独立作答。没有本地标准答案。
                </Sub>
              )}
              <Txt size={16} selectable testID="scratch-question">
                {sheet.question}
              </Txt>
              {linked && (
                <Stack gap={6}>
                  <Row wrap>
                    <Button
                      label={showSource ? '收起本次选段' : '对照本次选段'}
                      kind="soft"
                      onPress={() => {
                        if (!showSource) updateDraft({ ...sheet.draft, sawHelp: true });
                        show(!showSource);
                      }}
                    />
                  </Row>
                  {showSource && <SourceText selected={linked.selected} />}
                </Stack>
              )}
              {!sheet.model && (
                <Row>
                  <Button
                    label="修改题目"
                    kind="link"
                    onPress={() => {
                      reset();
                      expand(false);
                      setOpened(undefined);
                      setEditing(true);
                    }}
                  />
                </Row>
              )}
            </Panel>
            <View
              onLayout={(e) => {
                answerTop.current = e.nativeEvent.layout.y;
              }}
            >
              <Panel>
                {sheet.revisionCue && !sheet.feedback && !sheet.draft.review && (
                  <Stack gap={4}>
                    <Txt size={14} weight="600" tone="accent">
                      改答前的 AI 提问 · 仅供参考
                    </Txt>
                    <Sub selectable>{sheet.revisionCue.text}</Sub>
                  </Stack>
                )}
                <PracticePad
                  key={sheet.generation ?? tab}
                  task={{
                    topic: tab === '原题' ? '例题' : tab,
                    problem: { question: sheet.question, original, unverified: !!sheet.model },
                  }}
                  draft={sheet.draft}
                  reference={sheet.reference}
                  busy={request.busy}
                  onChange={updateDraft}
                />
                {tutorAvailable && (
                  <OwnTutor
                    tab={tab}
                    selected={linked?.selected}
                    cited={sheet.cited}
                    request={request}
                    open={!!active && active === opened}
                    onOpen={() => (active ? setOpened(active) : configure())}
                    onClose={() => {
                      reset();
                      setOpened(undefined);
                    }}
                    onSetup={configure}
                    question={sheet.question}
                    draft={sheet.draft}
                    feedback={sheet.feedback}
                    suggestion={sheet.feedback?.suggestion ?? sheet.revisionCue?.suggestion}
                    hasGenerated={!!sheets['AI 新题']}
                    onRevise={() => {
                      const draft = reviseStep({ ...sheet.draft, review: undefined });
                      save({ ...sheet, draft, feedback: undefined, revisionCue: sheet.feedback });
                      expand(false);
                      scrollRef.current?.scrollTo({ y: answerTop.current, animated: true });
                    }}
                  />
                )}
                {!!sheet.reference && (
                  <>
                    <Button
                      kind="link"
                      label={expanded ? '收起参考解析' : '查看参考解析'}
                      onPress={() => {
                        if (!expanded)
                          updateDraft({ ...sheet.draft, review: undefined, sawHelp: true });
                        expand(!expanded);
                      }}
                    />
                    {expanded && <Txt selectable>{sheet.reference}</Txt>}
                  </>
                )}
                <Button
                  label={tab !== '原题' ? '回看原题' : sheets.自测 ? '回到自测' : '改个条件自测'}
                  kind="soft"
                  onPress={() => switchTo(tab !== '原题' ? '原题' : '自测')}
                />
              </Panel>
            </View>
          </>
        )}
        <Button kind="link" label={linked ? '结束做题，回到资料' : '清空并退出'} onPress={finish} />
        {setup && (
          <Modal visible onRequestClose={closeSetup} animationType="slide">
            <TutorSetup onClose={closeSetup} />
          </Modal>
        )}
      </Page>
    </Modal>
  );
}

// Sheets, local references and revisions live only while this modal is open.
// Only OwnTutor constructs the allow-listed input to a per-action preview.
export function ScratchPractice() {
  const [open, setOpen] = useState(false);
  function exit() {
    Keyboard.dismiss();
    setOpen(false);
  }
  return (
    <>
      <Button
        kind="soft"
        icon={Pencil}
        label="用自己的题练"
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
      />
      {open && <ScratchSession exit={exit} />}
    </>
  );
}
