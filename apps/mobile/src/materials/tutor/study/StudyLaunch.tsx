import { useRef, useState } from 'react';
import { Keyboard, Modal, View, type ScrollView } from 'react-native';
import Camera from 'lucide-react-native/icons/camera';
import FileUp from 'lucide-react-native/icons/file-up';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import LibraryBig from 'lucide-react-native/icons/library-big';
import {
  Button,
  Line,
  Page,
  Panel,
  Row,
  Stack,
  Sub,
  Tap,
  Txt,
  useColors,
  useSingleColumn,
} from '../../../ui';
import { questionLimit } from '../protocol';
import { ScratchPractice } from '../ScratchPractice';
import { tutorAvailable, useTutor } from '../session';
import { ImportPanel, methods, type Method } from './ImportPanel';
import { Review, Sections, PhotoCheck } from './Selection';
import { ReadAlong, type StudyDraft } from './ReadAlong';
import { maxSelections, selectionError, type Excerpt, type Material } from './material';

type Start = Method | 'resume';
type Step = 'pick' | 'sections' | 'review' | 'read';
const entries = [
  ['file', FileUp, 'PDF、PPTX、Word'],
  ['photo', Camera, '作业、试卷、板书'],
  ['paste', NotebookPen, '文字或知识点'],
  ['library', LibraryBig, '本机复习卡与例题'],
] as const;
function Room({
  start,
  resume,
  save,
  close,
}: {
  start: Start;
  resume?: StudyDraft;
  save: (draft: StudyDraft) => void;
  close: () => void;
}) {
  const [step, setStep] = useState<Step>(resume ? 'read' : 'pick');
  const [notes, write] = useState('');
  const [direct, practice] = useState(false);
  const readingBack = useRef<(() => void) | null>(null);
  const [source, load] = useState<Material>();
  const [index, setPage] = useState(0);
  const [query, search] = useState('');
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [draft, update] = useState<StudyDraft>(resume ?? { selected: [], focus: '', answer: '' });
  const { selected } = draft;
  const method = start === 'resume' ? 'paste' : start;
  function go(next: Step) {
    Keyboard.dismiss();
    setStep(next);
  }
  function change(items: Excerpt[]) {
    update({ ...draft, selected: items });
  }
  function back() {
    Keyboard.dismiss();
    if (step === 'read') readingBack.current?.();
    else if (step === 'review' && source) go('sections');
    else if (step === 'review' && resume) {
      if (selectionError(selected)) update(resume);
      go('read');
    } else if (step === 'sections') {
      update({ selected: [], focus: '', answer: '' });
      load(undefined);
      search('');
      setPage(0);
      go('pick');
    } else close();
  }
  function begin(asQuestion: boolean) {
    change(selected.map((item) => ({ ...item, text: item.text.trim() })));
    practice(asQuestion);
    go('read');
  }
  const warning = selectionError(selected);
  const next = step === 'sections' ? 'review' : 'read';
  const footer =
    step === 'pick' ? undefined : (
      <Stack gap={6}>
        {step === 'review' && !!warning && <Sub warn>{warning}</Sub>}
        {step === 'review' &&
          !warning &&
          selected.map((item) => item.text.trim()).join('\n').length <= questionLimit && (
            <Button
              label="直接练这道题"
              kind={source?.kind === 'image' ? 'primary' : 'soft'}
              onPress={() => begin(true)}
            />
          )}
        <Button
          kind={step === 'review' && source?.kind === 'image' ? 'soft' : 'primary'}
          label={
            next === 'review'
              ? '核对选段（' + selected.length + ' / ' + maxSelections + '）'
              : '开始学习'
          }
          testID="study-next"
          disabled={next === 'review' ? !selected.length : !!warning}
          onPress={() => {
            if (next === 'read') begin(false);
            else go(next);
          }}
        />
      </Stack>
    );
  return (
    <Modal visible animationType="slide" onRequestClose={back}>
      {step === 'read' ? (
        <ReadAlong
          draft={draft}
          update={update}
          direct={direct}
          backRef={readingBack}
          edit={() => {
            practice(false);
            go('review');
          }}
          pause={() => save(draft)}
          exit={close}
        />
      ) : (
        <Page
          key={step}
          testID={'study-' + step}
          title={step === 'pick' ? methods[method] : step === 'sections' ? '选择原文' : '核对选段'}
          onBack={back}
          scrollRef={scroll}
          footer={footer}
        >
          {step === 'pick' && (
            <ImportPanel
              method={method}
              notes={notes}
              write={write}
              load={(doc) => {
                load(doc);
                go('sections');
              }}
            />
          )}
          {source?.photo && <PhotoCheck photo={source.photo} />}
          {step === 'sections' && source && (
            <Sections
              source={source}
              selected={selected}
              update={change}
              index={index}
              go={(n) => {
                setPage(n);
                scroll.current?.scrollTo({ y: 0, animated: false });
              }}
              query={query}
              search={(value) => {
                setPage(0);
                search(value);
              }}
            />
          )}
          {step === 'review' && <Review selected={selected} update={change} />}
          {step !== 'pick' && <Button kind="link" label="清空本次学习" onPress={close} />}
        </Page>
      )}
    </Modal>
  );
}

export function StudyLaunch() {
  const [start, open] = useState<Start>();
  const [stored, hold] = useState<StudyDraft>();
  const c = useColors(),
    narrow = useSingleColumn(),
    active = useTutor();
  function close() {
    Keyboard.dismiss();
    open(undefined);
    if (start === 'resume') hold(undefined);
  }
  return (
    <>
      <Panel testID="study-launch">
        <Stack gap={4}>
          <Txt weight="700" size={21} heading>
            用自己的资料学
          </Txt>
          <Sub>不限课程。先选一段，在本机回忆、做题，再决定是否请 AI 帮忙。</Sub>
        </Stack>
        {stored ? (
          <Stack gap={6}>
            <Button
              label={'继续本次学习 · ' + stored.selected.length + ' 段'}
              onPress={() => open('resume')}
            />
            <Sub>选段和草稿只留在这间练习室，离开或刷新会清空。</Sub>
            <Button label="清空并换资料" kind="link" onPress={() => hold(undefined)} />
          </Stack>
        ) : (
          <Row wrap gap={10} style={{ alignItems: 'stretch' }}>
            {entries.map(([id, Icon, caption]) => (
              <Tap
                key={id}
                label={methods[id]}
                testID={'study-' + id}
                style={{
                  flexBasis: narrow ? '100%' : '46%',
                  flexGrow: 1,
                  padding: 13,
                  backgroundColor: id === 'file' ? c.accent : c.soft,
                }}
                onPress={() => {
                  Keyboard.dismiss();
                  open(id);
                }}
              >
                <Stack gap={4}>
                  <View style={{ marginBottom: 4 }}>
                    <Icon size={22} color={id === 'file' ? c.selected : c.accent} strokeWidth={1.8} />
                  </View>
                  <Txt tone={id === 'file' ? 'selected' : 'softInk'} weight="600" size={15}>
                    {methods[id]}
                  </Txt>
                  <Txt size={13} tone={id === 'file' ? 'selected' : 'muted'}>
                    {caption}
                  </Txt>
                </Stack>
              </Tap>
            ))}
          </Row>
        )}
        <ScratchPractice />
        <Line />
        <Sub>
          {active
            ? '已启用 ' + active.label + '，发送前会请你确认。'
            : tutorAvailable
              ? 'AI 辅导已关闭，可按需开启。'
              : 'AI 辅导已关闭，离线版只在本机学习。'}
        </Sub>
      </Panel>
      {start && (
        <Room
          start={start}
          resume={start === 'resume' ? stored : undefined}
          close={close}
          save={(draft) => {
            hold(draft);
            open(undefined);
          }}
        />
      )}
    </>
  );
}
