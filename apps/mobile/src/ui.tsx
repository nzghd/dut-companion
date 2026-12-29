import React, { type ReactNode } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Platform,
  StyleSheet,
  Keyboard,
  KeyboardAvoidingView,
  type StyleProp,
  type ViewStyle,
  type TextStyle,
  type TextInputProps,
  useWindowDimensions,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Bookmark from 'lucide-react-native/icons/bookmark';
import Check from 'lucide-react-native/icons/check';
import Search from 'lucide-react-native/icons/search';
import X from 'lucide-react-native/icons/x';
import type { LucideIcon } from 'lucide-react-native';
import { useApp, useNav } from './runtime';

// A restrained coastal palette, with separate surfaces for each system appearance.
export const light = {
  bg: '#F2F6FC',
  paper: '#FFFFFF',
  ink: '#102746',
  muted: '#536983',
  accent: '#1459BA',
  soft: '#E8F1FF',
  softInk: '#1459BA',
  border: '#CBDCEF',
  line: '#E1E8F1',
  warm: '#AB5106',
  warmBg: '#FFF1DF',
  blue: '#535DB0',
  blueBg: '#ECEFFE',
  selected: '#FFFFFF',
  danger: '#BE1930',
  dangerBg: '#FFEBED',
  off: '#728499',
  chevron: '#93A8BF',
  tint: '#EDF3F9',
  field: '#E4EDF8',
  glass: '#FFFFFF',
  tab: '#E1ECFA',
  rim: '#D9E4F1',
  teal: '#00796B',
  tealBg: '#E2F6F1',
};
export const night: typeof light = {
  bg: '#0C1420',
  paper: '#162334',
  ink: '#F1F6FF',
  muted: '#A4B8CF',
  accent: '#8DBFFF',
  soft: '#152F50',
  softInk: '#B4D4FF',
  border: '#344960',
  line: '#2B4057',
  warm: '#FFB479',
  warmBg: '#422917',
  blue: '#A4C6FF',
  blueBg: '#192F50',
  selected: '#071C35',
  danger: '#FF8D90',
  dangerBg: '#482127',
  off: '#91A3B9',
  chevron: '#778DA6',
  tint: '#1C3049',
  field: '#172B42',
  glass: '#192A3F',
  tab: '#253A53',
  rim: '#2E435D',
  teal: '#7FE2CD',
  tealBg: '#123D35',
};
export const useColors = () => (useApp().dark ? night : light);
const webFont =
  Platform.OS === 'web'
    ? '"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
    : undefined;
function scaled(size: number) {
  return Platform.OS === 'web' && typeof document !== 'undefined'
    ? (size * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)) / 16
    : size;
}
// Use actual readable width so each shelf can become a list at an enlarged font size.
export function useSingleColumn() {
  const { width, fontScale } = useWindowDimensions();
  return width / (Platform.OS === 'web' ? scaled(1) : fontScale) < 350;
}

// Native edge-to-edge windows may stay full-height while the keyboard covers the content.
// On web, useWindowDimensions already follows the visual viewport.
function subscribeKeyboard(refresh: () => void) {
  if (Platform.OS === 'web') return () => {};
  const shown = Keyboard.addListener('keyboardDidShow', refresh);
  const hidden = Keyboard.addListener('keyboardDidHide', refresh);
  return () => {
    shown.remove();
    hidden.remove();
  };
}
const keyboardTop = () => (Platform.OS === 'web' ? null : (Keyboard.metrics()?.screenY ?? null));
export function useKeyboardTop() {
  return React.useSyncExternalStore(subscribeKeyboard, keyboardTop, () => null);
}

// Keep short landscape phones on the familiar bottom bar. A larger font
// should have more room, not fight a second column or a fixed sidebar.
export function useWorkspaceLayout() {
  const { width, height, fontScale } = useWindowDimensions();
  const scale = Math.max(1, Platform.OS === 'web' ? scaled(1) : fontScale);
  const mock =
    Platform.OS === 'web' &&
    typeof document !== 'undefined' &&
    document.documentElement.dataset.dutPreview === 'paper' &&
    !document.documentElement.hasAttribute('data-responsive');
  const wide = !mock && width / scale >= 960 && height / scale >= 540;
  const railWidth = wide ? Math.round(Math.min(250, Math.max(204, width / 6)) * scale) : 0;
  const split = !mock && (width - railWidth) / scale >= 748 && height / scale >= 500;
  return { wide, split, railWidth, width: mock && width >= 600 ? 390 : width };
}
export function Txt({
  children,
  size = 16,
  tone = 'ink',
  weight = '400',
  style,
  heading,
  selectable,
  center,
  testID,
}: {
  children?: ReactNode;
  size?: number;
  tone?: keyof typeof light;
  weight?: TextStyle['fontWeight'];
  style?: StyleProp<TextStyle>;
  heading?: boolean;
  selectable?: boolean;
  center?: boolean;
  testID?: string;
}) {
  const c = useColors();
  const fontSize = scaled(size);
  return (
    <Text
      testID={testID}
      selectable={selectable}
      accessibilityRole={heading ? 'header' : undefined}
      style={[
        {
          fontFamily: webFont,
          fontSize,
          lineHeight: Math.ceil(fontSize * (size >= 21 ? 1.32 : 1.48)),
          fontWeight: weight,
          letterSpacing: size >= 23 ? -0.55 : 0,
          color: c[tone],
          flexShrink: 1,
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Sub({
  children,
  warn = false,
  selectable = false,
}: {
  children: ReactNode;
  warn?: boolean;
  selectable?: boolean;
}) {
  return (
    <Txt size={14} tone={warn ? 'warm' : 'muted'} selectable={selectable}>
      {children}
    </Txt>
  );
}
export function Stack({
  children,
  gap = 10,
  style,
  testID,
}: {
  children: ReactNode;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <View testID={testID} style={[{ gap }, style]}>
      {children}
    </View>
  );
}
export function Row({
  children,
  gap = 8,
  wrap = false,
  style,
}: {
  children: ReactNode;
  gap?: number;
  wrap?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        { flexDirection: 'row', gap, alignItems: 'center', flexWrap: wrap ? 'wrap' : 'nowrap' },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Panel({
  children,
  flat,
  style,
  testID,
}: {
  children: ReactNode;
  flat?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const c = useColors();
  return (
    <Stack
      testID={testID}
      gap={flat ? 0 : 12}
      style={[
        {
          backgroundColor: c.paper,
          borderRadius: 16,
          borderCurve: 'continuous',

          padding: flat ? 0 : 18,
        },
        style,
      ]}
    >
      {children}
    </Stack>
  );
}
export function Line({ inset = 0 }: { inset?: number }) {
  return (
    <View
      style={{ marginLeft: inset, height: StyleSheet.hairlineWidth, backgroundColor: useColors().line }}
    />
  );
}
type PressProps = {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  disabled?: boolean;
  selected?: boolean;
  checked?: boolean;
  testID?: string;
  hint?: string;
};
export function Tap({
  label,
  onPress,
  style,
  children,
  disabled,
  selected,
  checked,
  testID,
  hint,
}: PressProps) {
  const c = useColors();
  const { alert, notify } = useApp();
  return (
    <Pressable
      testID={testID}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityRole={checked !== undefined ? 'checkbox' : 'button'}
      accessibilityState={{ disabled, selected, checked }}
      aria-pressed={Platform.OS === 'web' && checked === undefined ? selected : undefined}
      disabled={disabled}
      onPress={() => {
        if (alert) notify('');
        onPress();
      }}
      style={({ pressed }) => [
        {
          minWidth: 44,
          minHeight: 44,
          justifyContent: 'center',
          borderRadius: 12,
          opacity: disabled ? 0.65 : pressed ? 0.68 : 1,
        },
        pressed && { backgroundColor: c.soft },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}
export function ToolbarButton({
  icon: Icon,
  label,
  caption,
  inline = false,
  onPress,
  selected,
  testID,
}: {
  icon: LucideIcon;
  label: string;
  caption?: string;
  inline?: boolean;
  onPress: () => void;
  selected?: boolean;
  testID?: string;
}) {
  const c = useColors();
  return (
    <Tap
      label={label}
      selected={selected}
      onPress={onPress}
      testID={testID}
      style={{
        flexShrink: 1,
        alignItems: label === '返回' ? 'flex-start' : 'center',
        marginLeft: label === '返回' ? -7 : 0,
      }}
    >
      <Row
        gap={5}
        style={{
          paddingVertical: inline ? 7 : 4,
          paddingHorizontal: inline ? (caption ? 10 : 9) : 1,
          backgroundColor: inline ? c.soft : 'transparent',
          borderRadius: 12,
        }}
      >
        <Icon
          color={label === '返回' ? c.ink : c.accent}
          size={label === '返回' ? 23 : caption ? 17 : 20}
          strokeWidth={label === '返回' ? 2 : 1.8}
        />
        {caption ? (
          <Txt weight={selected ? '600' : '500'} size={14} tone="accent">
            {caption}
          </Txt>
        ) : null}
      </Row>
    </Tap>
  );
}

export type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'soft' | 'link' | 'border' | 'danger';
  icon?: LucideIcon;
  disabled?: boolean;
  grow?: boolean;
  a11y?: string;
  testID?: string;
  selected?: boolean;
};
export function Button({
  label,
  onPress,
  kind = 'primary',
  icon: Icon,
  disabled,
  grow,
  a11y,
  testID,
  selected,
}: ButtonProps) {
  const c = useColors();
  const tone =
    kind === 'primary'
      ? 'selected'
      : kind === 'danger'
        ? 'danger'
        : kind === 'border'
          ? 'ink'
          : kind === 'soft'
            ? 'softInk'
            : 'accent';
  const bg =
    kind === 'primary'
      ? c.accent
      : kind === 'danger'
        ? c.dangerBg
        : kind === 'border'
          ? c.tint
          : kind === 'soft'
            ? c.soft
            : 'transparent';
  return (
    <Tap
      testID={testID}
      disabled={disabled}
      label={a11y || label}
      selected={selected}
      onPress={onPress}
      style={[
        {
          backgroundColor: bg,
          borderRadius: 12,
          paddingVertical: kind === 'link' ? 7 : 11,
          paddingHorizontal: kind === 'link' ? 4 : 13,
          borderColor: c.border,
          borderWidth: 0,
          flexShrink: 1,
        },
        grow && { flex: 1 },
      ]}
    >
      <Row gap={6} style={{ justifyContent: 'center' }}>
        {Icon && <Icon color={c[tone]} size={18} strokeWidth={2.1} />}
        <Txt center weight="600" size={kind === 'link' ? 15 : 16} tone={tone}>
          {label}
        </Txt>
      </Row>
    </Tap>
  );
}
export function Chip({
  label,
  active,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const c = useColors();
  return (
    <Tap
      label={label}
      testID={testID}
      selected={active}
      onPress={onPress}
      style={{
        paddingHorizontal: 12,
        paddingVertical: 8,
        flexShrink: 1,
        backgroundColor: active ? c.soft : c.paper,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: active ? c.accent : c.border,
        borderRadius: 24,
      }}
    >
      <Txt size={14} center weight={active ? '600' : '400'} tone={active ? 'softInk' : 'muted'}>
        {label}
      </Txt>
    </Tap>
  );
}
export function Tag({
  children,
  kind = 'accent',
}: {
  children: ReactNode;
  kind?: 'accent' | 'blue' | 'warn' | 'muted' | 'teal';
}) {
  const c = useColors();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor:
          kind === 'teal'
            ? c.tealBg
            : kind === 'accent'
              ? c.soft
              : kind === 'warn'
                ? c.warmBg
                : kind === 'blue'
                  ? c.blueBg
                  : c.bg,
        borderRadius: 6,
        paddingHorizontal: 8,
        paddingVertical: 3,
        flexShrink: 1,
      }}
    >
      <Txt
        size={13}
        weight="600"
        tone={
          kind === 'teal'
            ? 'teal'
            : kind === 'warn'
              ? 'warm'
              : kind === 'blue'
                ? 'blue'
                : kind === 'muted'
                  ? 'muted'
                  : 'softInk'
        }
      >
        {children}
      </Txt>
    </View>
  );
}
export function Section({
  title,
  action,
  onPress,
  accessory,
  children,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
  accessory?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Stack gap={action ? 3 : 11}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: 2 }}>
        <Txt size={18} heading weight="700">
          {title}
        </Txt>
        {accessory ??
          (action && onPress ? <Button label={action} kind="link" onPress={onPress} /> : null)}
      </Row>
      {children}
    </Stack>
  );
}

export type Accent = 'accent' | 'teal' | 'blue' | 'warm';
export function Glyph({
  icon: Icon,
  tone = 'accent',
  size = 36,
}: {
  icon: LucideIcon;
  tone?: Accent;
  size?: number;
}) {
  const c = useColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        backgroundColor:
          tone === 'accent'
            ? c.soft
            : tone === 'teal'
              ? c.tealBg
              : tone === 'blue'
                ? c.blueBg
                : c.warmBg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={Math.round(size * 0.53)} strokeWidth={1.85} color={c[tone]} />
    </View>
  );
}
export function CatalogItem({
  icon,
  title,
  description,
  detail,
  tone = 'accent',
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  detail?: ReactNode;
  tone?: Accent;
}) {
  const c = useColors(),
    narrow = useSingleColumn();
  return (
    <Row gap={narrow ? 8 : 12}>
      <Glyph icon={icon} tone={tone} size={narrow ? 31 : 36} />
      <Stack gap={3} style={{ flex: 1 }}>
        <Txt size={16} weight="700">
          {title}
        </Txt>
        <Txt size={13} tone="muted" testID="catalog-description">
          {description}
        </Txt>
        {narrow ? detail : null}
      </Stack>
      <Row gap={5}>
        {narrow ? null : detail}
        <ChevronRight size={16} strokeWidth={2} color={c.chevron} />
      </Row>
    </Row>
  );
}

export function Item({
  title,
  emphasis,
  description,
  onPress,
  icon: Icon,
  iconTone,
  style,
  badge,
  detail,
  label,
  testID,
  disabled,
}: {
  title: string;
  emphasis?: ReactNode;
  description?: string;
  onPress: () => void;
  icon?: LucideIcon;
  iconTone?: Accent;
  style?: StyleProp<ViewStyle>;
  badge?: ReactNode;
  detail?: ReactNode;
  label?: string;
  testID?: string;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <Tap
      disabled={disabled}
      label={label ?? [title, description].filter(Boolean).join('，')}
      onPress={onPress}
      style={[
        { paddingHorizontal: 18, paddingVertical: description ? 13 : 14, borderRadius: 21 },
        style,
      ]}
      testID={testID}
    >
      <Row gap={11}>
        {Icon &&
          (iconTone ? (
            <Glyph icon={Icon} tone={iconTone} />
          ) : (
            <Icon color={c.accent} size={21} strokeWidth={1.75} />
          ))}
        <Stack gap={2} style={{ flex: 1 }}>
          {badge}
          <Txt size={16} weight={description ? '600' : '400'}>
            {emphasis ?? title}
          </Txt>
          {description ? <Sub>{description}</Sub> : null}
        </Stack>
        {detail}
        {!disabled && <ChevronRight color={c.chevron} size={16} strokeWidth={1.9} />}
      </Row>
    </Tap>
  );
}
export function Field({
  label,
  hideLabel = false,
  ...rest
}: TextInputProps & { label: string; hideLabel?: boolean }) {
  const c = useColors();
  return (
    <Stack gap={6}>
      {!hideLabel && (
        <Txt size={15} weight="600">
          {label}
        </Txt>
      )}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.off}
        selectionColor={c.accent}
        autoCorrect={false}
        {...rest}
        style={[
          {
            fontFamily: webFont,
            minHeight: 50,
            fontSize: scaled(16),
            color: c.ink,
            backgroundColor: c.paper,
            paddingVertical: 12,
            paddingHorizontal: 13,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: c.border,
          },
          rest.style,
        ]}
      />
    </Stack>
  );
}
// An explicit clear restores the normal page. Returning from a detail page
// leaves the user's query, filter and scroll position untouched.
export function useListQuery(initial = '') {
  const [query, update] = React.useState(initial);
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const setQuery = React.useCallback((value: string) => {
    update(value);
    if (!value.trim()) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);
  return { query, setQuery, scrollRef };
}
export function SearchBox({
  value,
  onChange,
  placeholder = '搜索通知、课程、指南、比赛、服务',
  label = '全局搜索',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}) {
  const c = useColors();
  const [focused, setFocused] = React.useState(false);
  const narrow = useSingleColumn();
  const compact: Record<string, string> = {
    '搜索通知、课程、指南、比赛、服务': '搜通知、课程、比赛…',
    '搜索课程、知识点或工具': '搜课程、知识点或工具',
    '搜索课程、知识点或文件名': '搜课程、知识点、文件',
    '搜比赛、主办方、方向或赛题': '搜比赛、主办方或赛题',
  };
  return (
    <Row
      gap={8}
      style={{
        borderWidth: 1,
        borderColor: focused ? c.accent : c.border,
        borderRadius: 13,
        paddingLeft: 14,
        backgroundColor: c.paper,
      }}
    >
      <Search color={c.muted} size={20} style={{ flexShrink: 0 }} strokeWidth={1.85} />
      <TextInput
        testID="search-input"
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={narrow ? (compact[placeholder] ?? placeholder) : placeholder}
        placeholderTextColor={c.muted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoCorrect={false}
        maxLength={160}
        returnKeyType="search"
        style={[
          {
            fontFamily: webFont,
            fontSize: scaled(16),
            flex: 1,
            minWidth: 0,
            minHeight: 45,
            color: c.ink,
            paddingVertical: 8,
            paddingRight: 5,
          },
          Platform.OS === 'web' && ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle),
        ]}
      />
      {value ? (
        <Tap label="清空搜索" onPress={() => onChange('')} style={{ alignItems: 'center' }}>
          <View style={{ padding: 2, borderRadius: 14, backgroundColor: c.off }}>
            <X color={c.paper} size={13} strokeWidth={2.6} />
          </View>
        </Tap>
      ) : null}
    </Row>
  );
}
export function Favorite({ entry }: { entry: string }) {
  const { state, commit } = useApp();
  const c = useColors();
  const on = state.favorites.includes(entry);
  return (
    <Tap
      label={on ? '取消收藏' : '收藏'}
      selected={on}
      testID="favorite"
      onPress={() =>
        void commit(
          { type: 'favorite', key: entry, value: !on },
          on ? '已取消收藏，计划不受影响' : '已收藏',
        )
      }
      style={{
        paddingHorizontal: 1,
      }}
    >
      <Row gap={4}>
        <Bookmark size={20} color={c.accent} fill={on ? c.accent : 'none'} />
        <Txt size={14} tone="accent" weight="500">
          {on ? '已收藏' : '收藏'}
        </Txt>
      </Row>
    </Tap>
  );
}
export function Tick({ title, done, onPress }: { title: string; done: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Tap
      label={(done ? '撤销完成' : '标为完成') + '，' + title}
      checked={done}
      onPress={onPress}
      style={{ alignItems: 'center' }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 14,
          borderWidth: 1.55,
          borderColor: done ? c.accent : c.chevron,
          backgroundColor: done ? c.accent : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {done && <Check size={17} color={c.selected} strokeWidth={3} />}
      </View>
    </Tap>
  );
}
export function Message({ children, warn = false }: { children: ReactNode; warn?: boolean }) {
  const c = useColors();
  return (
    <View style={{ padding: 13, borderRadius: 12, backgroundColor: warn ? c.warmBg : c.soft }}>
      <Txt size={14} tone={warn ? 'warm' : 'softInk'}>
        {children}
      </Txt>
    </View>
  );
}
export function Page({
  onBack,
  title,
  right,
  subtitle,
  footer,
  children,
  root = false,
  banner,
  scrollRef,
  testID,
  onScroll,
  padded = true,
}: {
  onBack?: () => void;
  title?: string;
  right?: ReactNode;
  subtitle?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  root?: boolean;
  banner?: ReactNode;
  scrollRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  testID?: string;
  padded?: boolean;
  onScroll?: React.ComponentProps<typeof ScrollView>['onScroll'];
}) {
  const c = useColors();
  const nav = useNav();
  const safe = useSafeAreaInsets();
  const { wide, width } = useWorkspaceLayout();
  const padding = 16;
  const focused = useIsFocused();
  return (
    <KeyboardAvoidingView
      aria-hidden={!focused}
      importantForAccessibility={focused ? 'auto' : 'no-hide-descendants'}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{
        flex: 1,
        display: Platform.OS === 'web' && !focused ? 'none' : 'flex',
        backgroundColor: c.bg,
        paddingLeft: safe.left,
        paddingRight: safe.right,
        paddingTop: safe.top,
      }}
    >
      {safe.top > 0 && (banner || (title && !root)) ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: safe.top,
            backgroundColor: c.paper,
          }}
        />
      ) : null}
      {!!title && !root && (
        <Row
          style={{
            backgroundColor: c.paper,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: c.line,
            paddingHorizontal: Math.max(padding, (width - safe.left - safe.right - 728) / 2),
            paddingVertical: 5,
            minHeight: 55,
          }}
        >
          <View style={{ flex: 1, minWidth: 44, alignItems: 'flex-start' }}>
            <ToolbarButton label="返回" icon={ChevronLeft} onPress={onBack ?? (() => nav.goBack())} />
          </View>
          <Txt center size={17} weight="600" heading testID="page-title" style={{ maxWidth: '58%' }}>
            {title}
          </Txt>
          <View style={{ flex: 1, minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
        </Row>
      )}
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        testID={testID || 'page-scroll'}
        keyboardShouldPersistTaps="handled"
        // The web scroll view also emits scroll events for focus and history
        // restoration. They must not blur the next field the user is typing in.
        keyboardDismissMode={Platform.OS === 'web' ? 'none' : 'on-drag'}
        contentContainerStyle={{
          maxWidth: wide && root ? 1040 : 760,
          alignSelf: 'center',
          width: '100%',
          paddingHorizontal: padded ? padding : 0,
          paddingBottom: 36,
          paddingTop: banner ? (wide ? 22 : 0) : padded ? 15 : 0,
          gap: 16,
        }}
      >
        {banner}
        {!banner && title && root ? (
          <Stack gap={3}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt size={28} weight="700" heading>
                {title}
              </Txt>
              {right}
            </Row>
            {typeof subtitle === 'string' ? <Sub>{subtitle}</Sub> : subtitle}
          </Stack>
        ) : null}
        {children}
      </ScrollView>
      {!footer && !root && safe.bottom > 0 && (
        <View
          testID="page-safe-bottom"
          pointerEvents="none"
          style={{ height: safe.bottom, backgroundColor: c.paper }}
        />
      )}
      {footer ? (
        <View
          style={{
            paddingTop: 12,
            borderTopColor: c.line,
            borderTopWidth: StyleSheet.hairlineWidth,
            paddingBottom: Math.max(14, safe.bottom),
            paddingHorizontal: padding,
            backgroundColor: c.paper,
          }}
        >
          <View style={{ width: '100%', alignSelf: 'center', maxWidth: 725 }}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Segment<T extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  const c = useColors();
  return (
    <Row
      gap={2}
      style={{ padding: 3, borderRadius: 25, backgroundColor: c.field, alignItems: 'stretch' }}
    >
      {items.map((item) => (
        <Tap
          key={item}
          onPress={() => onChange(item)}
          style={{
            flex: 1,
            backgroundColor: item === value ? c.paper : 'transparent',
            borderRadius: 24,
            minHeight: 38,
            boxShadow: item === value ? '0px 1px 2px rgba(20,50,95,0.08)' : 'none',
            paddingHorizontal: 3,
            paddingVertical: 7,
          }}
          selected={item === value}
          label={item}
        >
          <Txt
            center
            size={14}
            tone={item === value ? 'accent' : 'muted'}
            weight={item === value ? '600' : '400'}
          >
            {item}
          </Txt>
        </Tap>
      ))}
    </Row>
  );
}
