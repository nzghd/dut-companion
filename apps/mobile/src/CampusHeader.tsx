import { useId, type ReactNode } from 'react';
import Svg, { Defs, Image as SvgImage, Mask, Rect, LinearGradient, Stop } from 'react-native-svg';
import { Image, Platform, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Row, Txt, useColors, useSingleColumn, useWorkspaceLayout } from './ui';
import { useApp } from './runtime';

// The supplied design board is a local sprite sheet. The viewport only includes
// each vignette, never the reference time, labels, example data or controls.
const scenes = {
  home: [426, 110, 838, 397],
  library: [1213, 110, 1666, 333],
  guides: [2028, 110, 2494, 305],
  calendar: [2867, 110, 3322, 333],
  mine: [3650, 110, 4150, 305],
} as const;
type Scene = keyof typeof scenes;
const art = require('../assets/campus-scenes.png');
function Illustration({ scene }: { scene: Scene }) {
  const { width } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const narrow = useSingleColumn();
  const { dark } = useApp();
  const c = useColors();
  const [left, top, right, bottom] = scenes[scene];
  const scale =
    Math.min(0.55, Math.max(0.36, (width - safe.left - safe.right) / 780)) * (narrow ? 0.9 : 1);
  const maskId = 'vignette' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const masked = dark && Platform.OS !== 'web';
  const fadeColor = dark && Platform.OS !== 'web' ? c.paper : '#FFFFFF';
  const artWidth = (right - left) * scale,
    artHeight = (bottom - top) * scale;
  return (
    <View
      testID={scene === 'home' ? 'coast-art' : 'scene-' + scene}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        ...(scene === 'home' && !narrow ? { bottom: 0 } : { top: 0 }),
        right: 0,
        width: artWidth,
        height: artHeight,
        overflow: 'hidden',
        backgroundColor: c.paper,
        opacity: narrow ? 0.63 : 1,
        ...(dark && Platform.OS === 'web'
          ? { mixBlendMode: 'screen' as const, filter: 'invert(1) hue-rotate(180deg)' }
          : {}),
      }}
    >
      {masked ? (
        <Svg width={artWidth} height={artHeight} viewBox={`0 0 ${right - left} ${bottom - top}`}>
          <Defs>
            <Mask
              id={maskId}
              maskType="luminance"
              maskUnits="userSpaceOnUse"
              x={0}
              y={0}
              width={right - left}
              height={bottom - top}
            >
              <SvgImage
                href={art}
                x={-left}
                y={-top}
                width={4212}
                height={1888}
                preserveAspectRatio="none"
              />
            </Mask>
          </Defs>
          <Rect width="100%" height="100%" fill={c.accent} />
          <Rect width="100%" height="100%" fill={c.paper} mask={'url(#' + maskId + ')'} />
        </Svg>
      ) : (
        <Image
          accessible={false}
          source={art}
          fadeDuration={0}
          resizeMode="stretch"
          resizeMethod="none"
          style={{
            position: 'absolute',
            width: 4212 * scale,
            height: 1888 * scale,
            left: -left * scale,
            top: -top * scale,
          }}
        />
      )}
      {scene === 'home' && (
        <Svg width={artWidth} height={artHeight} style={{ position: 'absolute', bottom: 0, left: 0 }}>
          <Defs>
            <LinearGradient id={maskId + 'bottom'} x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0" stopColor={fadeColor} stopOpacity={0.86} />
              <Stop offset="0.14" stopColor={fadeColor} stopOpacity={0} />
              <Stop offset="0.85" stopColor={fadeColor} stopOpacity={0} />
              <Stop offset="1" stopColor={fadeColor} stopOpacity={0.62} />
            </LinearGradient>
            <LinearGradient id={maskId + 'left'} x1="0%" x2="100%" y1="0%" y2="0%">
              <Stop offset="0" stopColor={fadeColor} stopOpacity={1} />
              <Stop offset="0.17" stopColor={fadeColor} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={'url(#' + maskId + 'bottom)'} />
          <Rect width="100%" height="100%" fill={'url(#' + maskId + 'left)'} />
        </Svg>
      )}
    </View>
  );
}

export function CampusHeader({
  scene,
  compact = false,
  title,
  action,
  subtitle,
  control,
  children,
}: {
  scene: Scene;
  compact?: boolean;
  title: string;
  action?: ReactNode;
  subtitle: ReactNode;
  control?: ReactNode;
  children?: ReactNode;
}) {
  const c = useColors(),
    narrow = useSingleColumn();
  const { wide } = useWorkspaceLayout();
  const home = scene === 'home';
  return (
    <View
      style={{
        marginHorizontal: wide ? 0 : -16,
        borderRadius: wide ? 20 : 0,
        overflow: 'hidden',
        backgroundColor: c.paper,
      }}
      testID={'masthead-' + scene}
    >
      <View style={compact ? { display: 'none' } : undefined}>
        <Illustration scene={scene} />
        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            minHeight: home ? 143 : 95,
            paddingBottom: home ? 16 : 8,
            justifyContent: 'space-between',
            gap: home ? 1 : 8,
          }}
        >
          <Row gap={14} style={{ minHeight: 44, alignSelf: 'flex-start', maxWidth: '100%' }} wrap>
            <Txt size={narrow ? 24 : 28} weight="700" heading>
              {title}
            </Txt>
            {action}
          </Row>
          {typeof subtitle === 'string' ? (
            <Txt
              size={14}
              tone="muted"
              style={{ alignSelf: 'flex-start', maxWidth: narrow ? '78%' : '62%' }}
            >
              {subtitle}
            </Txt>
          ) : (
            subtitle
          )}
        </View>
      </View>
      {control ? (
        <View style={{ paddingHorizontal: home ? 18 : 16, marginTop: home && !compact ? 0 : 13 }}>
          {!home && (
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: '50%',
                backgroundColor: c.bg,
              }}
            />
          )}
          {control}
        </View>
      ) : null}
      {children}
    </View>
  );
}
