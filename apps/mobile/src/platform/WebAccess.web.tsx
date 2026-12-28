import { useEffect, useState } from 'react';
import { Row, Stack, Txt, Panel, Button, useColors } from '../ui';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import Globe from 'lucide-react-native/icons/globe';
import { View } from 'react-native';

type InstallPrompt = Event & { prompt: () => Promise<unknown> };
const installHost = () => window as Window & { dutInstall?: InstallPrompt };
function readStatus() {
  return document.documentElement.dataset.dutCache;
}
export function WebAccess({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState(readStatus);
  const c = useColors();
  const [prompt, setPrompt] = useState<InstallPrompt | null>(() => installHost().dutInstall ?? null);
  useEffect(() => {
    function update() {
      setStatus(readStatus());
    }
    function pending(e: Event) {
      setPrompt(e as InstallPrompt);
    }
    function installed() {
      setPrompt(null);
    }
    window.addEventListener('dutcache', update);
    window.addEventListener('beforeinstallprompt', pending);
    window.addEventListener('appinstalled', installed);
    update();
    return () => {
      window.removeEventListener('dutcache', update);
      window.removeEventListener('beforeinstallprompt', pending);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);
  if (!status) return null;
  const ready = status === 'ready' || status === 'waiting';
  const Icon = ready ? CircleCheck : Globe;
  const label =
    status === 'waiting'
      ? '有新版本可用'
      : ready
        ? '离线内容已就绪'
        : status === 'loading'
          ? '正在准备离线内容'
          : '当前为在线浏览';
  const line = (
    <Row gap={6}>
      <Icon color={ready ? c.teal : c.muted} size={compact ? 15 : 18} />
      <Txt size={compact ? 13 : 16} weight="500" tone={ready ? 'teal' : 'muted'}>
        {label}
      </Txt>
    </Row>
  );
  if (compact) return <View style={{ marginBottom: 5 }}>{line}</View>;
  return (
    <Panel testID="web-access">
      <Stack gap={8}>
        {line}
        {status === 'waiting' && (
          <Txt size={14} tone="accent">
            先保存编辑，再关闭所有大工同行窗口，重新打开即可更新。
          </Txt>
        )}
        <Txt size={14} tone="muted">
          {ready
            ? '断网仍可查看内置资料、查通知快照和管理计划。'
            : '联网打开并等待离线内容就绪后再断网。'}
          外部网站和在线辅导需要网络。
        </Txt>
        <Txt size={14} tone="muted">
          记录只保存在当前浏览器，清除网站数据会删除记录。网页版不发送系统提醒，可在计划详情导出日历文件。
        </Txt>
        {!window.matchMedia('(display-mode: standalone)').matches &&
          (prompt ? (
            <Button
              label="安装到设备"
              kind="link"
              onPress={() => {
                setPrompt(null);
                delete installHost().dutInstall;
                void prompt.prompt().catch(() => {});
              }}
            />
          ) : (
            <Txt size={14} tone="accent">
              可从浏览器菜单安装，或用 Safari 分享中的“添加到主屏幕”。
            </Txt>
          ))}
      </Stack>
    </Panel>
  );
}
