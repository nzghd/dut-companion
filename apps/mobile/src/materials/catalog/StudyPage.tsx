import { useRef, useState } from 'react';
import { Keyboard, type ScrollView } from 'react-native';
import Plus from 'lucide-react-native/icons/plus';
import Copy from 'lucide-react-native/icons/copy';
import ExternalLink from 'lucide-react-native/icons/external-link';
import { useApp, useNav } from '../../runtime';
import {
  Favorite,
  Page,
  Panel,
  Section,
  Row,
  Tag,
  Sub,
  Line,
  Txt,
  Stack,
  Button,
  Message,
  Item,
} from '../../ui';
import { launcher } from '../../platform/browse';
import { Entries } from '../../screens/common';
import { ExercisePanel } from '../tutor/ExercisePanel';
import {
  findMaterial,
  subjects,
  studyKey,
  checkedOn,
  relatedMaterials,
  materialUrl,
  type Material,
} from './index';

function SourcePanel({ item }: { item: Material }) {
  const { seed, notify } = useApp();
  const nav = useNav();
  const url = materialUrl(item.id);
  const parent = item.folderId ? findMaterial(item.folderId) : undefined;
  const root = item.repository && seed.sources.find((s) => s.id === item.repository);
  const [notice, setNotice] = useState('');
  const [showLink, toggleLink] = useState(false);
  if (!url) return null;
  return (
    <>
      <Panel>
        <Stack gap={4}>
          <Txt weight="600" size={16}>
            {item.provider}
          </Txt>
          <Sub>
            {new URL(url).hostname} · {checkedOn} 核对
          </Sub>
        </Stack>
        <Line />
        <Txt selectable>{item.note}</Txt>
        {item.location && (
          <Stack gap={4}>
            <Txt size={14} tone="muted">
              原仓库路径
            </Txt>
            <Txt size={15} selectable>
              {item.location}
            </Txt>
          </Stack>
        )}
        <Row wrap>
          <Button
            grow
            label={item.category === '目录' && item.repository ? '打开目录' : '打开原站'}
            icon={ExternalLink}
            testID="study-open"
            onPress={async () => setNotice(await launcher.study(item.id))}
          />
          <Button
            grow
            label="复制链接"
            icon={Copy}
            kind="border"
            onPress={async () => notify(await launcher.copyText(url))}
          />
        </Row>
        {!!notice && <Message>{notice}</Message>}
        <Sub>
          {item.repository
            ? '学生社区整理，可能与本学期教学不同。仅链接原页面，请核对发布者说明和使用许可。'
            : '通过系统浏览器访问。登录、选课、校园网和附件权限由原站管理。'}
        </Sub>
        <Button
          label={showLink ? '收起链接' : '查看完整链接'}
          kind="link"
          onPress={() => toggleLink(!showLink)}
        />
        {showLink && <Sub selectable>{decodeURI(url)}</Sub>}
      </Panel>
      {(parent || !!root) && (
        <Section title="原站找不到文件？">
          <Panel flat>
            {parent && (
              <Item
                title="查看所在课程目录"
                description={parent.title}
                onPress={() => nav.push('Entry', { entry: studyKey(parent) })}
              />
            )}
            {!!parent && !!root && <Line inset={18} />}
            {root && (
              <Item
                title="资料库首页与使用说明"
                description={root.title}
                onPress={() => nav.push('Entry', { entry: 'source:' + root.id })}
              />
            )}
          </Panel>
        </Section>
      )}
    </>
  );
}
export function StudyPage({ id }: { id: string }) {
  const nav = useNav();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  function readNextQuestion() {
    Keyboard.dismiss();
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: false }));
  }
  const item = findMaterial(id);
  if (!item)
    return (
      <Page title="资料已撤下">
        <Message warn>原条目不可用。已建计划仍保留，不会打开外部链接。</Message>
      </Page>
    );
  const entry = studyKey(item),
    subject = subjects[item.subject],
    other = relatedMaterials(item);
  return (
    <Page
      scrollRef={scrollRef}
      testID="study-detail-scroll"
      title={item.exercise ? '随堂练习' : '资料详情'}
      right={<Favorite entry={entry} />}
      footer={
        <Row>
          <Button
            grow
            kind="soft"
            label="同课资料"
            onPress={() => nav.push('StudyLibrary', { subject: item.subject })}
          />
          <Button
            grow
            label="加入计划"
            icon={Plus}
            onPress={() =>
              nav.push('Editor', { title: '复习' + subject.title + ' · ' + item.title, origin: entry })
            }
          />
        </Row>
      }
    >
      <Stack gap={10}>
        <Row wrap>
          <Tag kind={item.exercise ? 'teal' : item.channel === '社区' ? 'blue' : 'accent'}>
            {item.channel === '社区'
              ? '学生社区'
              : item.channel === '校方'
                ? '校方来源'
                : item.exercise
                  ? '离线原创'
                  : '开放资源'}
          </Tag>
          <Sub>
            {subject.title} · {item.format || item.category}
          </Sub>
        </Row>
        <Txt size={22} weight="700" heading selectable>
          {item.title}
        </Txt>
      </Stack>
      {item.exercise ? (
        <ExercisePanel
          key={item.id}
          id={item.id}
          exercise={item.exercise}
          onChangeQuestion={readNextQuestion}
        />
      ) : (
        <SourcePanel item={item} />
      )}
      {!!other.length && (
        <Section
          title="换一种方式学"
          action="同一主题"
          onPress={() => nav.push('StudyLibrary', { subject: item.subject })}
        >
          <Entries entries={other.map(studyKey)} />
        </Section>
      )}
      <Button kind="link" label="反馈资料问题" onPress={() => nav.push('Correct', { entry })} />
    </Page>
  );
}
