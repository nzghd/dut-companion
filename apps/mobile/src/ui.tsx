import React, { type ReactNode } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Platform,
  StyleSheet,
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
  bg: '#F4F7FB',
  paper: '#FFFFFF',
  ink: '#12263F',
  muted: '#526880',
  accent: '#0759B8',
  soft: '#E8F1FD',
  softInk: '#084E9C',
  border: '#D3DFEB',
  line: '#E1E8F1',
  warm: '#AD450B',
  warmBg: '#FFF2E8',
  blue: '#35599C',
  blueBg: '#ECF1FB',
  selected: '#FFFFFF',
  danger: '#BE1930',
  dangerBg: '#FFEBED',
  off: '#697F98',
  chevron: '#93A8BF',
  tint: '#EDF3F9',
  field: '#EDF3FA',
  glass: '#FFFFFF',
  tab: '#E1ECFA',
  rim: '#D9E4F1',
  teal: '#087368',
  tealBg: '#E2F5F1',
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
          boxShadow: '0px 2px 9px rgba(31,73,120,0.035)',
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
  onPress,
  selected,
  testID,
}: {
  icon: LucideIcon;
  label: string;
  caption?: string;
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
        borderRadius: 13,
        backgroundColor: selected ? c.soft : c.paper,
        borderColor: c.rim,
        borderWidth: StyleSheet.hairlineWidth,
        boxShadow: '0px 2px 6px rgba(25,20,40,0.045)',
        alignItems: 'center',
        paddingHorizontal: caption ? 13 : 0,
        flexShrink: 1,
      }}
    >
      <Row gap={5} style={{ paddingVertical: 6 }}>
        <Icon color={selected ? c.accent : c.ink} size={caption ? 18 : 23} strokeWidth={1.8} />
        {caption ? (
          <Txt weight="500" size={15} tone={selected ? 'accent' : 'ink'}>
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
          borderRadius: 13,
          paddingVertical: 11,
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
        paddingHorizontal: 11,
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
  kind?: 'accent' | 'blue' | 'warn' | 'muted';
}) {
  const c = useColors();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor:
          kind === 'accent' ? c.soft : kind === 'warn' ? c.warmBg : kind === 'blue' ? c.blueBg : c.bg,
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
          kind === 'warn' ? 'warm' : kind === 'blue' ? 'blue' : kind === 'muted' ? 'muted' : 'softInk'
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
  children,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
  children: ReactNode;
}) {
  return (
    <Stack gap={action ? 3 : 10}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: 2 }}>
        <Txt size={18} heading weight="700">
          {title}
        </Txt>
        {action && onPress ? <Button label={action} kind="link" onPress={onPress} /> : null}
      </Row>
      {children}
    </Stack>
  );
}
// Keep small metadata on the title line. The description can then use the full
// text column even at 360 dp with enlarged fonts and a saved/progress marker.
export function CatalogItem({
  icon: Icon,
  title,
  description,
  detail,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  detail?: ReactNode;
  children?: ReactNode;
}) {
  const c = useColors();
  return (
    <Stack gap={2}>
      <Row gap={9}>
        <View
          style={{
            backgroundColor: c.soft,
            borderRadius: 9,
            width: 28,
            height: 28,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon size={18} color={c.accent} strokeWidth={1.8} />
        </View>
        <Txt weight="600" size={17} style={{ flex: 1 }}>
          {title}
        </Txt>
        <Row gap={5}>
          {detail}
          <ChevronRight size={16} strokeWidth={2.1} color={c.chevron} />
        </Row>
      </Row>
      <Stack gap={2} style={{ marginLeft: 36 }}>
        <Txt size={14} tone="muted" testID="catalog-description">
          {description}
        </Txt>
        {children}
      </Stack>
    </Stack>
  );
}
export function Item({
  title,
  emphasis,
  description,
  onPress,
  icon: Icon,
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
        {Icon && <Icon color={c.accent} size={23} strokeWidth={1.65} />}
        <Stack gap={2} style={{ flex: 1 }}>
          {badge}
          <Txt size={17} weight={description ? '500' : '400'}>
            {emphasis ?? title}
          </Txt>
          {description ? <Sub>{description}</Sub> : null}
        </Stack>
        {detail}
        {!disabled && <ChevronRight color={c.chevron} size={17} strokeWidth={2.6} />}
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
            borderWidth: 0,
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
  placeholder = '搜索课程、指南、比赛、服务',
  label = '全局搜索',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}) {
  const c = useColors();
  const [focused, setFocused] = React.useState(false);
  return (
    <Row
      gap={8}
      style={{
        borderWidth: 1,
        borderColor: focused ? c.accent : c.rim,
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
        placeholder={placeholder}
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
            minHeight: 43,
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
        paddingHorizontal: 11,
        backgroundColor: c.glass,
        borderRadius: 25,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: c.rim,
      }}
    >
      <Row gap={4}>
        <Bookmark size={20} color={c.accent} fill={on ? c.accent : 'none'} />
        <Txt size={14} tone="accent" weight="600">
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
          width: 23,
          height: 23,
          borderRadius: 14,
          borderWidth: 1.55,
          borderColor: done ? c.accent : c.off,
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
  scrollRef,
  testID,
  padded = true,
}: {
  onBack?: () => void;
  title?: string;
  right?: ReactNode;
  subtitle?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  root?: boolean;
  scrollRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  testID?: string;
  padded?: boolean;
}) {
  const c = useColors();
  const nav = useNav();
  const safe = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const padding = width < 380 ? 16 : 18;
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
      {!!title && !root && (
        <Row
          style={{
            backgroundColor: c.bg,
            paddingHorizontal: padding,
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
        testID={testID || 'page-scroll'}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          maxWidth: 760,
          alignSelf: 'center',
          width: '100%',
          paddingHorizontal: padded ? padding : 0,
          paddingBottom: 36 + (!root && !footer ? safe.bottom : 0),
          paddingTop: padded ? 12 : 0,
          gap: root ? 16 : 18,
        }}
      >
        {title && root ? (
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
      {footer ? (
        <View
          style={{
            paddingTop: 9,
            paddingBottom: Math.max(14, safe.bottom),
            paddingHorizontal: padding,
            backgroundColor: c.bg,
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
            boxShadow: item === value ? '0px 1px 4px rgba(20,18,38,0.1)' : 'none',
            paddingHorizontal: 3,
            paddingVertical: 7,
          }}
          selected={item === value}
          label={item}
        >
          <Txt center size={14} weight={item === value ? '600' : '400'}>
            {item}
          </Txt>
        </Tap>
      ))}
    </Row>
  );
}
