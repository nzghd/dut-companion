import { useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import Camera from 'lucide-react-native/icons/camera';
import FileUp from 'lucide-react-native/icons/file-up';
import Images from 'lucide-react-native/icons/images';
import {
  Button,
  Field,
  Line,
  Message,
  Panel,
  Row,
  SearchBox,
  Stack,
  Sub,
  Tap,
  Txt,
  useColors,
} from '../../../ui';
import { cardIds, getCard } from '../../model';
import { originals } from '../../catalog/original';
import { subjects } from '../../catalog/subjects';
import { choose } from './choose';
import { readError, type ImportMode } from './files';
import { material, pdfWindow, type Material } from './material';

export const methods = {
  file: '导入课件或文档',
  photo: '拍照或选图',
  paste: '粘贴笔记',
  library: '从资料库选',
};
export type Method = keyof typeof methods;

function Sources({ load }: { load: (value: Material) => void }) {
  const [query, setQuery] = useState('');
  const items = [
    ...cardIds.map((id) => {
      const card = getCard(id)!;
      return {
        label: card.topic,
        group: '复习卡 · ' + card.tag,
        concept: card.concept,
        question: card.question,
      };
    }),
    ...originals.flatMap(({ subject, title, exercise }) =>
      exercise
        ? [
            {
              label: title,
              group: '原创练习 · ' + subjects[subject].title,
              concept: exercise.concept,
              question: exercise.question,
            },
          ]
        : [],
    ),
  ].filter((item) =>
    [item.label, item.group, item.concept, item.question]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );
  return (
    <Stack>
      <Sub>可选本机复习卡与原创题的概念和题干。外部网站、参考解析和答案不会导入。</Sub>
      <SearchBox
        label="查找本机资料"
        placeholder="输入主题或知识点"
        value={query}
        onChange={setQuery}
      />
      {!items.length && <Sub>未找到相关内容。可以返回导入自己的资料。</Sub>}
      {items.map((item) => (
        <Stack gap={4} key={item.group + item.label}>
          <Tap
            label={'选用' + item.label}
            onPress={() =>
              load(
                material('card', [{ page: 1, text: item.concept + '\n' + item.question }], item.label),
              )
            }
          >
            <Sub>{item.group}</Sub>
            <Txt weight="600">{item.label}</Txt>
          </Tap>
          <Line />
        </Stack>
      ))}
    </Stack>
  );
}
export function ImportPanel({
  method,
  load,
  notes,
  write,
}: {
  method: Method;
  load: (value: Material) => void;
  notes: string;
  write: (text: string) => void;
}) {
  const [pending, report] = useState('');
  const [error, fail] = useState('');
  const [first, setFirst] = useState('');
  const [custom, setCustom] = useState(false);
  const current = useRef<AbortController | null>(null);
  const c = useColors();
  useEffect(
    () => () => {
      current.current?.abort();
      current.current = null;
    },
    [],
  );
  async function open(mode: ImportMode) {
    if (current.current) return;
    const page = custom ? Number(first.trim() || 1) : 1;
    if (!Number.isSafeInteger(page) || page < 1 || page > 99999) {
      fail('请填写 1 至 99999 的起始页。');
      return;
    }
    Keyboard.dismiss();
    const control = new AbortController();
    current.current = control;
    fail('');
    report('请在本机选择文件…');
    try {
      const result = await choose(mode, page, control.signal, (text) => {
        if (!control.signal.aborted) report(text);
      });
      if (result && !control.signal.aborted) load(result);
    } catch (e) {
      if (!control.signal.aborted) fail(readError(e));
    } finally {
      if (current.current === control) {
        current.current = null;
        report('');
      }
    }
  }
  if (method === 'library')
    return (
      <Panel>
        <Sources load={load} />
      </Panel>
    );
  return (
    <Panel>
      {method === 'paste' ? (
        <>
          <Txt weight="700" size={18}>
            把要学的内容放在这里
          </Txt>
          <Sub>可粘贴课堂笔记、教材片段，或写下一个知识点。每行会单独列出，方便挑选。</Sub>
          <Field
            label="笔记或课本原文"
            placeholder="例如，写下老师给出的定义和一个没看懂的例子"
            multiline
            value={notes}
            onChangeText={(text) => {
              write(text);
              fail('');
            }}
            spellCheck={false}
            autoComplete="off"
            style={{ minHeight: 178, backgroundColor: c.bg, textAlignVertical: 'top' }}
          />
          <Button
            label="选择段落"
            disabled={!notes.trim()}
            onPress={() => {
              try {
                load(material('paste', [{ page: 1, text: notes }]));
              } catch (e) {
                fail(readError(e));
              }
            }}
          />
        </>
      ) : method === 'photo' ? (
        <>
          <Txt weight="700" size={18}>
            题目、试卷或课堂笔记
          </Txt>
          <Sub>尽量拍正、拍清楚，避开姓名和学号。图片只在本机识别，手写、公式和表格请逐字核对。</Sub>
          {!pending && (
            <>
              <Button icon={Camera} label="拍一张题目" onPress={() => void open('camera')} />
              <Button
                icon={Images}
                label="从相册选择"
                kind="soft"
                onPress={() => void open('gallery')}
              />
            </>
          )}
          <Sub>支持 JPG、PNG 和 WebP，单张不超过 16 MB。部分浏览器会打开文件选择器。</Sub>
        </>
      ) : (
        <>
          <Txt weight="700" size={18}>
            先在本机读一段
          </Txt>
          <Sub>PDF、PPTX、DOCX、TXT 或 MD，单份不超过 16 MB。旧版 PPT、DOC 请先另存为新版或 PDF。</Sub>
          {!pending && (
            <>
              <Button icon={FileUp} label="选择本机文件" onPress={() => void open('file')} />
              <Row wrap>
                <Button
                  label={custom ? '从第一页开始' : '指定 PDF 起始页'}
                  kind="link"
                  onPress={() => {
                    setCustom(!custom);
                    fail('');
                  }}
                />
              </Row>
              {custom && (
                <Field
                  label="PDF 起始页"
                  keyboardType="number-pad"
                  value={first}
                  onChangeText={setFirst}
                  placeholder="1"
                  maxLength={5}
                />
              )}
            </>
          )}
          <Sub>
            PDF 从指定页起一次读取最多 {pdfWindow} 页，扫描页会尝试识别。幻灯片和 Word
            仅读取正文文字，图表可单独拍照。
          </Sub>
        </>
      )}
      {!!pending && (
        <Stack>
          <Txt weight="600" tone="accent" testID="study-progress">
            {pending}
          </Txt>
          <Button
            label="取消读取"
            kind="border"
            onPress={() => {
              current.current?.abort();
              current.current = null;
              report('');
            }}
          />
        </Stack>
      )}
      {!!error && <Message warn>{error}</Message>}
      <Line />
      <Sub>不会自动上传或保存到资料库。读完后由你选段、修改，再决定是否使用 AI。</Sub>
    </Panel>
  );
}
