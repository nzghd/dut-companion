import { useRef, useState } from 'react';
import {
  Modal,
  Keyboard,
  useWindowDimensions,
  View,
  ScrollView,
  Pressable,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import X from 'lucide-react-native/icons/x';
import Send from 'lucide-react-native/icons/send';
import Info from 'lucide-react-native/icons/info';
import { Row, Stack, Txt, Sub, Tap, Line, Button, useColors, useSingleColumn } from '../../ui';
import { tokenLimit, type Preview } from './protocol';

// Render only the reviewed fields from the existing session. Credentials never enter the sheet.
export function SendSheet({
  preview,
  busy,
  onCancel,
  onConfirm,
  replacesPractice,
}: {
  preview: Preview;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  replacesPractice?: boolean;
}) {
  const { height, fontScale } = useWindowDimensions();
  const pinned = height / fontScale >= 430;
  const short = height / fontScale < 660;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const layout = useRef({ viewport: 0, content: 0, offset: 0 });
  const [pageAction, setPageAction] = useState<'下一屏' | '回开头'>();
  function measure(change: Partial<typeof layout.current>) {
    const { viewport, content, offset } = Object.assign(layout.current, change);
    setPageAction(
      !viewport || content <= viewport + 2
        ? undefined
        : offset + viewport >= content - 2
          ? '回开头'
          : '下一屏',
    );
  }
  function turnPage() {
    const { viewport, offset, content } = layout.current;
    // Keep the last line in view when advancing through a long question.
    const y =
      pageAction === '回开头'
        ? 0
        : Math.min(content - viewport, offset + Math.max(1, viewport - Math.min(42, viewport / 4)));
    // Rapid keyboard or button presses can arrive before the next scroll event.
    measure({ offset: y });
    scroll.current?.scrollTo({ y, animated: false });
  }
  const c = useColors(),
    safe = useSafeAreaInsets(),
    narrow = useSingleColumn();
  const warning = (
    <Row
      gap={8}
      style={{
        backgroundColor: c.warmBg,
        paddingHorizontal: 13,
        paddingVertical: 11,
        marginHorizontal: 16,
        marginBottom: 12,
        borderRadius: 13,
        alignItems: 'flex-start',
      }}
    >
      <Info size={16} color={c.warm} style={{ marginTop: 1 }} />
      <Txt size={13} tone="warm" style={{ flex: 1 }}>
        {short
          ? '请核对全文。发送会使用密钥，可能产生费用且无法撤回。'
          : '会用你的密钥发送以上内容和模型参数，可能产生费用。请移除个人信息。请求发出后无法撤回。'}
      </Txt>
    </Row>
  );
  return (
    <Modal
      visible
      onShow={Keyboard.dismiss}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: 'rgba(14,35,61,0.38)',
          paddingTop: safe.top,
          paddingLeft: safe.left,
          paddingRight: safe.right,
        }}
      >
        <Pressable accessible={false} onPress={onCancel} style={StyleSheet.absoluteFill} />
        <View
          accessibilityViewIsModal
          testID="send-sheet"
          style={{
            backgroundColor: c.paper,
            maxHeight: '92%',
            width: '100%',
            alignSelf: 'center',
            maxWidth: 620,
            borderTopLeftRadius: 23,
            borderTopRightRadius: 23,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              marginTop: 10,
              marginBottom: 8,
              width: 44,
              height: 4,
              borderRadius: 3,
              alignSelf: 'center',
              backgroundColor: c.border,
            }}
          />
          <Row style={{ paddingHorizontal: 22, paddingBottom: 6 }}>
            <Txt size={narrow ? 18 : 21} weight="700" heading style={{ flex: 1 }}>
              {busy ? '正在等待回复' : '发送前确认'}
            </Txt>
            {pageAction && <Button label={pageAction} kind="link" onPress={turnPage} />}
            <Tap
              label={busy ? '关闭并停止等待' : '关闭确认'}
              onPress={onCancel}
              style={{ alignItems: 'center', marginRight: -9 }}
            >
              <X size={21} color={c.muted} strokeWidth={1.8} />
            </Tap>
          </Row>
          <ScrollView
            ref={scroll}
            testID="send-review-scroll"
            onLayout={(e) => measure({ viewport: e.nativeEvent.layout.height })}
            onContentSizeChange={(_, content) => measure({ content })}
            onScroll={(e) => measure({ offset: e.nativeEvent.contentOffset.y })}
            scrollEventThrottle={16}
            style={{ flexShrink: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 22,
              paddingTop: 10,
              paddingBottom: 14,
              gap: 12,
            }}
            keyboardShouldPersistTaps="handled"
          >
            <Stack gap={6}>
              <Txt weight="600">
                {preview.target.label} · {preview.target.model}
              </Txt>
              <Sub selectable>{preview.target.endpoint}</Sub>
              <Sub>
                非流式回复 · 最多 {tokenLimit} tokens
                {preview.target.provider === 'deepseek' ? ' · 关闭深度思考' : ''}
              </Sub>
            </Stack>
            <Line />
            <Stack gap={7}>
              <Txt weight="700">
                {preview.goal ?? preview.hintStep ?? preview.action}
                {preview.goal && preview.hintStep ? ' · ' + preview.hintStep : ''} ·{' '}
                {preview.source === 'own' ? '自带题 · ' : ''}
                {preview.topic}
              </Txt>
              {preview.source === 'own' && (
                <Sub>只发当前题干和本次作答。请确认题目可公开，已去除个人信息。</Sub>
              )}
              {preview.source === 'study' && (
                <Stack gap={8}>
                  <Sub>
                    只发送下列选段文字、已填写的问题与本次作答。原文件、图片、文件名及其他段落留在本机。请确认内容可分享且已去除个人信息。
                  </Sub>
                  {preview.excerpts?.map((text, i) => (
                    <Stack gap={4} key={i}>
                      <Txt weight="600">选段 [{i + 1}]</Txt>
                      <Txt size={15} selectable testID={'send-excerpt-' + (i + 1)}>
                        {text}
                      </Txt>
                    </Stack>
                  ))}
                  {!!preview.question && <Txt weight="600">问题</Txt>}
                </Stack>
              )}
              {replacesPractice && <Sub warn>收到新题后会替换上一道 AI 新题及其作答。</Sub>}
              {!!preview.question && (
                <Txt size={15} selectable testID="send-question">
                  {preview.question}
                </Txt>
              )}
            </Stack>
            <Stack gap={7}>
              <Txt weight="700">本次作答</Txt>
              <Txt size={15} selectable testID="send-answer">
                {preview.answer ||
                  (preview.source === 'study' ? '本次不发送作答' : '未填写，不发送作答')}
              </Txt>
            </Stack>
            <Stack gap={7}>
              <Txt weight="700">教学指令</Txt>
              <Sub selectable>{preview.instruction}</Sub>
            </Stack>
            {!pinned && warning}
          </ScrollView>
          {pinned && warning}
          <Row
            gap={10}
            style={{
              borderTopColor: c.line,
              borderTopWidth: StyleSheet.hairlineWidth,
              paddingTop: 12,
              paddingHorizontal: 16,
              paddingBottom: Math.max(safe.bottom, 16),
              alignItems: 'stretch',
            }}
          >
            <Button grow={busy} kind="soft" label={busy ? '停止等待' : '取消发送'} onPress={onCancel} />
            {!busy && (
              <Button grow icon={narrow ? undefined : Send} label="确认发送一次" onPress={onConfirm} />
            )}
          </Row>
        </View>
      </View>
    </Modal>
  );
}
