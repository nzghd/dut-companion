import { useMemo, useState } from 'react';
import { Image, Keyboard, ScrollView, View } from 'react-native';
import Circle from 'lucide-react-native/icons/circle';
import CircleCheck from 'lucide-react-native/icons/circle-check';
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
import {
  locationOf,
  matchingPages,
  maxSelections,
  selectionLimit,
  type Excerpt,
  type Material,
  type Paragraph,
  type Photo,
} from './material';

type SelectionProps = {
  selected: readonly Excerpt[];
  update: (items: Excerpt[]) => void;
};
export function PhotoCheck({ photo }: { photo: Photo }) {
  const [zoom, enlarge] = useState(false);
  const [width, resize] = useState(0);
  const scale = zoom ? 2.25 : 1;
  const display = Math.min(width, (630 * photo.width) / photo.height) * scale;
  return (
    <Panel>
      <Row wrap style={{ justifyContent: 'space-between' }}>
        <Txt weight="700">图片对照</Txt>
        <Button kind="soft" label={zoom ? '还原图片' : '放大图片'} onPress={() => enlarge(!zoom)} />
      </Row>
      <View onLayout={(e) => resize(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <ScrollView
            horizontal
            key={scale}
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
          >
            <Image
              accessible
              accessibilityLabel="拍题图片的本机预览"
              resizeMode="contain"
              testID="study-photo-preview"
              source={{ uri: 'data:image/jpeg;base64,' + photo.jpeg }}
              style={{
                width: display,
                height: (display * photo.height) / photo.width,
                borderRadius: 9,
              }}
            />
          </ScrollView>
        )}
      </View>
      <Sub>{zoom ? '左右滑动查看细节。' : ''}仅供本机校对，不会发给 AI。</Sub>
    </Panel>
  );
}
export function Sections({
  source,
  selected,
  update,
  index,
  go,
  query,
  search,
}: SelectionProps & {
  source: Material;
  index: number;
  go: (index: number) => void;
  query: string;
  search: (text: string) => void;
}) {
  const c = useColors();
  const [jump, setJump] = useState('');
  const [notice, warn] = useState('');
  const [adding, add] = useState(false);
  const [manual, write] = useState('');
  const [visible, show] = useState(20);
  const pages = useMemo(() => matchingPages(source, query), [source, query]);
  const current = pages[index];
  const more = pages.length > 1;
  const change = (n: number) => {
    Keyboard.dismiss();
    warn('');
    setJump('');
    show(20);
    go(n);
  };
  const controls = (
    <Row wrap gap={6} style={{ justifyContent: 'space-between' }}>
      {more && (
        <Button label="上一页" kind="link" disabled={index <= 0} onPress={() => change(index - 1)} />
      )}
      <Txt weight="600" tone="accent" size={15}>
        {current?.label}
      </Txt>
      {more && (
        <Button
          label="下一页"
          kind="link"
          disabled={index >= pages.length - 1}
          onPress={() => change(index + 1)}
        />
      )}
    </Row>
  );
  function toggle(block: Paragraph) {
    warn('');
    if (selected.some((item) => item.block === block)) {
      update(selected.filter((item) => item.block !== block));
      return;
    }
    if (selected.length >= maxSelections) {
      warn('已选满 ' + maxSelections + ' 段，请先移除一段。');
      return;
    }
    update(
      [...selected, { block, text: block.text }].sort(
        (a, b) => (Number(a.block.id) || Infinity) - (Number(b.block.id) || Infinity),
      ),
    );
  }
  const total = source.total;
  const first = source.pages[0].page,
    last = source.pages[source.pages.length - 1].page;
  return (
    <>
      <Stack gap={6}>
        <Txt size={18} weight="700">
          {source.title}
          {source.kind === 'pdf'
            ? ' · 共 ' + total + ' 页'
            : source.kind === 'pptx'
              ? ' · 共 ' + total + ' 张'
              : ''}
        </Txt>
        {source.kind === 'pdf' && total > source.pages.length && (
          <Sub>
            当前为第 {first} 至 {last} 页。其他章节可重新导入并指定起始页。
          </Sub>
        )}
        <Sub>点选需要的段落，可以跨页。下一步可以删改文字。</Sub>
        {(source.pages.length > 1 || source.pages[0].blocks.length > 5) && (
          <SearchBox
            label="查找资料原文"
            value={query}
            placeholder="搜索原文中的词句"
            onChange={(text) => {
              warn('');
              show(20);
              search(text);
            }}
          />
        )}
        {!!query.trim() && (
          <Sub>
            {pages.length
              ? '找到 ' + pages.length + ' 处页面，已保留其他选段。'
              : '没有匹配的段落，请换个词。'}
          </Sub>
        )}
        {!query.trim() && pages.length > 5 && (
          <Row wrap>
            <View style={{ flex: 1, minWidth: 105 }}>
              <Field
                label="跳转页码"
                hideLabel
                placeholder={first + ' – ' + last}
                keyboardType="number-pad"
                value={jump}
                onChangeText={setJump}
                maxLength={5}
              />
            </View>
            <Button
              label="跳转"
              kind="soft"
              onPress={() => {
                const i = pages.findIndex((p) => p.page === Number(jump));
                if (i < 0) warn('请输入已读取范围内的编号。');
                else change(i);
              }}
            />
          </Row>
        )}
        {!!notice && <Message warn>{notice}</Message>}
      </Stack>
      {source.photo && !selected.some((s) => s.block.id === 'manual') && (
        <Panel>
          {!source.pages[0].blocks.length || adding ? (
            <>
              <Field
                label="手动补录题目"
                multiline
                value={manual}
                onChangeText={write}
                placeholder="对照图片补写题干、数字或公式"
                autoComplete="off"
                spellCheck={false}
                maxLength={1800}
                style={{ minHeight: 92, textAlignVertical: 'top' }}
              />
              <Button
                label="加入本次选段"
                disabled={!manual.trim() || selected.length >= maxSelections}
                onPress={() => {
                  Keyboard.dismiss();
                  update([
                    ...selected,
                    {
                      block: { id: 'manual', position: '图片 · 手动补录', text: '', scan: false },
                      text: manual.trim(),
                    },
                  ]);
                }}
              />
            </>
          ) : (
            <Button kind="link" label="有漏字？手动补录" onPress={() => add(true)} />
          )}
        </Panel>
      )}
      {current && (
        <Panel>
          {controls}
          {!current.blocks.length && <Sub>这一页没有可读文字，图片内容可以单独拍照。</Sub>}
          {current.blocks.some((b) => b.scan) && (
            <Sub warn>图片识别可能有误，请检查公式、符号和数字。</Sub>
          )}
          {current.blocks.slice(0, visible).map((block) => {
            const indexInSelection = selected.findIndex((item) => item.block === block);
            const checked = indexInSelection >= 0;
            const Icon = checked ? CircleCheck : Circle;
            return (
              <Tap
                key={block.id}
                checked={checked}
                testID={'study-block-' + block.id}
                label={block.position + '，' + block.text}
                onPress={() => toggle(block)}
                style={{
                  borderWidth: 1,
                  borderColor: checked ? c.accent : c.border,
                  backgroundColor: checked ? c.soft : c.paper,
                  padding: 12,
                }}
              >
                <Row gap={10} style={{ alignItems: 'flex-start' }}>
                  <Icon size={19} style={{ marginTop: 2 }} color={checked ? c.accent : c.muted} />
                  <Stack style={{ flex: 1 }} gap={5}>
                    <Txt size={15} tone={checked ? 'softInk' : 'ink'}>
                      {block.text}
                    </Txt>
                    {checked && selected[indexInSelection].text !== block.text && (
                      <Sub>选段已编辑，取消选择会移除修改。</Sub>
                    )}
                  </Stack>
                </Row>
              </Tap>
            );
          })}
          {current.blocks.length > visible && (
            <Button label="继续显示段落" kind="soft" onPress={() => show(visible + 20)} />
          )}
          {current.blocks.length > 6 && more && controls}
        </Panel>
      )}
    </>
  );
}
export function Review({ selected, update }: SelectionProps) {
  const [editing, edit] = useState('');
  const c = useColors();
  const count = selected.reduce((sum, item) => sum + item.text.trim().length, 0);
  return (
    <>
      <Stack gap={5}>
        <Txt size={18} weight="700">
          {selected.length} 段 · {count} / {selectionLimit} 字
        </Txt>
        <Sub>删掉无关内容和身份信息，校对识别结果。这里只改本次选段，原文件不变。</Sub>
      </Stack>
      {selected.map((item, i) => {
        const { block, text } = item;
        const change = (value: string) =>
          update(selected.map((it) => (it === item ? { block, text: value } : it)));
        return (
          <Panel key={block.id}>
            <Txt weight="600" size={14} tone="accent">
              [{i + 1}] {locationOf(item)}
            </Txt>
            {editing === block.id ? (
              <Stack>
                <Field
                  multiline
                  label={'选段 ' + (i + 1) + ' 的文字'}
                  value={text}
                  onChangeText={change}
                  spellCheck={false}
                  autoComplete="off"
                  style={{ backgroundColor: c.bg, minHeight: 122, textAlignVertical: 'top' }}
                />
                {block.text !== '' && text !== block.text && (
                  <>
                    <Sub selectable>原文 · {block.text}</Sub>
                    <Button label="恢复原文" kind="link" onPress={() => change(block.text)} />
                  </>
                )}
              </Stack>
            ) : (
              <Txt size={16} selectable testID={'review-text-' + (i + 1)}>
                {text || '选段为空，请编辑或移除。'}
              </Txt>
            )}
            <Line />
            <Row wrap style={{ justifyContent: 'space-between' }}>
              <Button
                label={editing === block.id ? '完成编辑' : '编辑文字'}
                a11y={editing === block.id ? '完成编辑' : '编辑选段 ' + (i + 1)}
                onPress={() => {
                  Keyboard.dismiss();
                  edit(editing === block.id ? '' : block.id);
                }}
                kind="soft"
              />
              <Button
                label="移除"
                a11y={'移除选段 ' + (i + 1)}
                kind="link"
                onPress={() => update(selected.filter((it) => it !== item))}
              />
            </Row>
          </Panel>
        );
      })}
      {!selected.length && <Sub>已移除所有选段。返回原文可重新选择。</Sub>}
    </>
  );
}
