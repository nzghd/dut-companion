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
import type { Preview } from './protocol';

// Render only the reviewed fields from the existing session. Credentials never enter the sheet.
export function SendSheet({
  preview,
  busy,
  onCancel,
  onConfirm,
}: {
  preview: Preview;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { height, fontScale } = useWindowDimensions();
  const pinned = height / fontScale >= 510;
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
        会用你的密钥发送以上内容和模型参数，可能产生费用。请移除个人信息。请求发出后无法撤回。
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
            <Txt size={21} weight="700" heading style={{ flex: 1 }}>
              {busy ? '正在等待回复' : '发送前确认'}
            </Txt>
            <Tap
              label={busy ? '关闭并停止等待' : '关闭确认'}
              onPress={onCancel}
              style={{ alignItems: 'center', marginRight: -9 }}
            >
              <X size={21} color={c.muted} strokeWidth={1.8} />
            </Tap>
          </Row>
          <ScrollView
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
            </Stack>
            <Line />
            <Stack gap={7}>
              <Txt weight="700">
                {preview.action} · {preview.topic}
              </Txt>
              <Txt size={15} selectable>
                {preview.question}
              </Txt>
            </Stack>
            <Stack gap={7}>
              <Txt weight="700">本次作答</Txt>
              <Txt size={15} selectable>
                {preview.answer || '未填写，不发送作答'}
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
