import { useEffect, useState } from 'react';
import { Image, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Download from 'lucide-react-native/icons/download';
import Share from 'lucide-react-native/icons/share';
import Trash2 from 'lucide-react-native/icons/trash';
import FolderOpen from 'lucide-react-native/icons/folder-open';
import ZoomIn from 'lucide-react-native/icons/zoom-in';
import ZoomOut from 'lucide-react-native/icons/zoom-out';
import { type Routes, useApp, useNav } from '../runtime';
import { Page, Row, Stack, Txt, Button, Message, Sub } from '../ui';
import { StudyPage } from './StudyPage';
import { formatFileSize } from './fileLabel';
import { files } from './files';
import { type CardId, getCard, hasCard, fileSize } from './model';

const previews = {
  linear: require('../../assets/cards/linear.png'),
  os: require('../../assets/cards/os.png'),
  net: require('../../assets/cards/net.png'),
  physics: require('../../assets/cards/physics.png'),
};
export function useCardFile(id: CardId) {
  const { state, notify, commit } = useApp();
  const [busy, setBusy] = useState(false);
  const saved = state.files.includes(id) && files.exists(id);
  async function perform(action: 'save' | 'remove' | 'open' | 'share') {
    if (busy) return;
    setBusy(true);
    try {
      await files[action](id);
      if (action === 'save') {
        if (!(await commit({ type: 'file', courseId: id, saved: true }, '已保存至下载管理')))
          files.remove(id);
      } else if (action === 'remove') {
        if (
          !(await commit(
            { type: 'file', courseId: id, saved: false },
            '已删除下载文件，收藏和计划不变',
          ))
        )
          await files.save(id);
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      const message =
        error instanceof Error && /^(此系统|当前浏览器|缺少系统|保存的文件)/.test(error.message)
          ? error.message
          : '无法操作文件，请检查可用空间或稍后重试。';
      notify(message);
    } finally {
      setBusy(false);
    }
  }
  return { busy, saved, perform };
}
export function FileActions({ id, manager = false }: { id: CardId; manager?: boolean }) {
  const { busy, saved, perform } = useCardFile(id);
  const nav = useNav();
  const [confirm, setConfirm] = useState(false);
  return (
    <Stack gap={8}>
      <Row wrap>
        <Button
          kind="soft"
          grow
          icon={FolderOpen}
          label={manager ? '打开文件' : '预览 PDF'}
          onPress={() => nav.push('Pdf', { id })}
        />
        {saved ? (
          <Button
            grow
            disabled={busy}
            kind="border"
            label="系统分享"
            icon={Share}
            onPress={() => void perform('share')}
          />
        ) : (
          <Button
            grow
            disabled={busy}
            label="保存 PDF"
            icon={Download}
            onPress={() => void perform('save')}
          />
        )}
      </Row>
      {saved &&
        manager &&
        (confirm ? (
          <Stack>
            <Sub>仅删除已保存的 PDF，保留原版复习卡、收藏与计划。</Sub>
            <Row>
              <Button grow label="取消" kind="border" onPress={() => setConfirm(false)} />
              <Button
                grow
                kind="danger"
                disabled={busy}
                label="确认删除"
                onPress={() => void perform('remove')}
              />
            </Row>
          </Stack>
        ) : (
          <Button kind="link" icon={Trash2} label="删除下载" onPress={() => setConfirm(true)} />
        ))}
    </Stack>
  );
}
function Preview({ id }: { id: CardId }) {
  const { width } = useWindowDimensions();
  const { saved, busy, perform } = useCardFile(id);
  const { seed } = useApp();
  const [zoom, setZoom] = useState(false);
  const [uri, setUri] = useState<string | null>(null);
  const [warning, setWarning] = useState('');
  const [previewWidth, setPreviewWidth] = useState(width - 38);
  useEffect(() => {
    let active = true;
    files
      .preview(id)
      .then((data) => {
        if (active) setUri(data);
      })
      .catch(() => {
        if (active) setWarning('系统渲染失败，已切换到原始 PDF 的离线预览图。');
      });
    return () => {
      active = false;
    };
  }, [id]);
  const label = seed.courses.find((c) => c.id === id)?.title ?? '复习卡';
  const w = previewWidth * (zoom ? 1.85 : 1);
  const inline = !!StudyPage && !!uri && Platform.OS === 'ios' && !warning;
  const rendered = Platform.OS === 'android' ? uri : null;
  return (
    <Page
      title="原创复习卡"
      footer={
        <Row>
          <Button
            grow
            kind="border"
            label={Platform.OS === 'web' ? '导出 PDF' : '系统打开'}
            icon={FolderOpen}
            disabled={busy}
            onPress={() => void perform('open')}
          />
          {saved ? (
            <Button
              grow
              label="系统分享"
              icon={Share}
              disabled={busy}
              onPress={() => void perform('share')}
            />
          ) : (
            <Button
              grow
              label="保存 PDF"
              icon={Download}
              disabled={busy}
              onPress={() => void perform('save')}
            />
          )}
        </Row>
      }
    >
      <Row>
        <Stack style={{ flex: 1 }} gap={3}>
          <Txt size={21} heading weight="700">
            {label}
          </Txt>
          <Sub>
            {saved ? '已保存' : '随应用提供'} · PDF · {formatFileSize(fileSize(id))}
          </Sub>
        </Stack>
        {inline ? (
          <Sub>双指缩放</Sub>
        ) : (
          <Button
            kind="link"
            label={zoom ? '缩小' : '放大'}
            icon={zoom ? ZoomOut : ZoomIn}
            onPress={() => setZoom(!zoom)}
          />
        )}
      </Row>
      {warning ? <Message warn>{warning}</Message> : null}
      <View
        onLayout={(e) => setPreviewWidth(e.nativeEvent.layout.width)}
        style={{ borderRadius: 10, overflow: 'hidden' }}
      >
        {inline && StudyPage && uri ? (
          <StudyPage
            uri={uri}
            accessibilityLabel={label + '，原创复习卡'}
            style={{ width: '100%', height: (previewWidth * 880) / 600 }}
            onError={(event) =>
              setWarning(
                (event.nativeEvent.reason === 'password' ? '此文件已加密。' : '文件无法读取。') +
                  '已切换到离线预览图。',
              )
            }
          />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={zoom} style={{ width: '100%' }}>
            <Image
              testID={rendered ? 'rendered-pdf' : 'page-preview'}
              source={rendered ? { uri: rendered } : previews[id]}
              accessible
              accessibilityLabel={label + '，' + getCard(id)?.topic + '，可返回课程查看大字正文'}
              style={{ width: w, height: (w * 880) / 600 }}
              resizeMode="contain"
            />
          </ScrollView>
        )}
      </View>
      <Sub>第 1 页，共 1 页。团队学习笔记，不代表大工教学大纲。仅分享本页原创内容。</Sub>
    </Page>
  );
}
export function Pdf({ route }: NativeStackScreenProps<Routes, 'Pdf'>) {
  const id = route.params.id;
  if (!hasCard(id))
    return (
      <Page title="文件">
        <Message warn>文件未收录或无分享授权。</Message>
      </Page>
    );
  return <Preview id={id} />;
}
