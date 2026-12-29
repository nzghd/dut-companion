import { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Keyboard, Platform, ScrollView, Image } from 'react-native';
import {
  NavigationContainer,
  useNavigationContainerRef,
  StackActions,
  DefaultTheme,
  DarkTheme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Bell from 'lucide-react-native/icons/bell';
import Trophy from 'lucide-react-native/icons/trophy';
import School from 'lucide-react-native/icons/school';
import { WebAccess } from './platform/WebAccess';
import { useBrowserBack } from './platform/browserBack';
import House from 'lucide-react-native/icons/house';
import FolderClosed from 'lucide-react-native/icons/folder-closed';
import Compass from 'lucide-react-native/icons/compass';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import UserRound from 'lucide-react-native/icons/user-round';
import { systemClock, type Clock } from '@dut/domain';
import { ContentError } from '@dut/content';
import { load, Runtime, useApp, useNav, type Boot, type Routes, type TabId } from './runtime';
import { Row, Tap, Txt, Stack, useColors, useWorkspaceLayout } from './ui';
import { onOpenReminder } from './data/notificationOpen';
import { Home } from './screens/Home';

// Keep secondary screens (PDF rendering, notices and file operations in particular)
// out of the first render. Metro still puts all required modules in the offline bundle.
const entries = (): typeof import('./screens/Entries') => require('./screens/Entries');
const screens = {
  TimedMock: () =>
    (require('./materials/mock/MockPage') as typeof import('./materials/mock/MockPage')).MockPage,
  StudyLibrary: () =>
    (require('./materials/catalog/Shelf') as typeof import('./materials/catalog/Shelf')).StudyLibrary,
  TutorSettings: () =>
    (require('./materials/tutor/Settings') as typeof import('./materials/tutor/Settings'))
      .TutorSettings,
  Competitions: () =>
    (require('./competitions/Browse') as typeof import('./competitions/Browse')).Browse,
  ContestFilters: () =>
    (require('./competitions/Browse') as typeof import('./competitions/Browse')).ContestFilters,
  CampusRaces: () =>
    (require('./competitions/CampusRaces') as typeof import('./competitions/CampusRaces')).CampusRaces,
  Policies: () =>
    (require('./competitions/Policies') as typeof import('./competitions/Policies')).Policies,
  Editor: () => (require('./screens/Plan') as typeof import('./screens/Plan')).Editor,
  Calendar: () => (require('./screens/Calendar') as typeof import('./screens/Calendar')).Calendar,
  ProfileScreen: () =>
    (require('./screens/Profile') as typeof import('./screens/Profile')).ProfileScreen,
  Guides: () => (require('./screens/Guides') as typeof import('./screens/Guides')).Guides,
  Library: () => (require('./screens/Library') as typeof import('./screens/Library')).Library,
  Pdf: () => (require('./materials/Pdf') as typeof import('./materials/Pdf')).Pdf,
  Licenses: () => (require('./screens/Licenses') as typeof import('./screens/Licenses')).Licenses,
  Privacy: () => (require('./screens/Privacy') as typeof import('./screens/Privacy')).Privacy,
  Entry: () => entries().Entry,
  Collection: () => entries().Collection,
  Correct: () => entries().Correct,
  Notices: () => (require('./notices/Board') as typeof import('./notices/Board')).Notices,
  NoticeDetail: () => (require('./notices/Board') as typeof import('./notices/Board')).NoticeDetail,
  NoticeSettings: () =>
    (require('./notices/Settings') as typeof import('./notices/Settings')).NoticeSettings,
  Services: () => entries().Services,
  Mine: () => entries().Mine,
};
const Root = createNativeStackNavigator<Routes>();
const Tabs = createBottomTabNavigator<Record<TabId, undefined>>();
const tabs = {
  Home: ['首页', House],
  Library: ['资料', FolderClosed],
  Guides: ['成长', Compass],
  Calendar: ['日历', CalendarDays],
  Mine: ['我的', UserRound],
} as const;
function Bar({ state, navigation, descriptors }: BottomTabBarProps) {
  const safe = useSafeAreaInsets();
  const c = useColors();
  // A custom bar must honor the active screen's keyboard setting itself.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const shown = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    setTyping(Keyboard.isVisible());
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  const { wide, railWidth } = useWorkspaceLayout();
  const nav = useNav();
  function select(route: (typeof state.routes)[number]) {
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (route.key !== state.routes[state.index].key && !event.defaultPrevented)
      navigation.navigate(route.name);
  }
  if (wide)
    return (
      <View
        testID="side-navigation"
        style={{
          width: railWidth + safe.left,
          paddingLeft: 18 + safe.left,
          paddingRight: 18,
          paddingTop: Math.max(safe.top, 20),
          paddingBottom: Math.max(safe.bottom, 18),
          backgroundColor: c.paper,
          borderRightWidth: StyleSheet.hairlineWidth,
          borderRightColor: c.rim,
        }}
      >
        <ScrollView contentContainerStyle={{ flexGrow: 1, gap: 6 }}>
          <Row gap={10} style={{ paddingHorizontal: 7, marginTop: 8, marginBottom: 30 }}>
            <Image
              source={require('../assets/icon.png')}
              accessible={false}
              style={{ width: 35, height: 35, borderRadius: 10 }}
            />
            <Txt size={21} weight="700">
              大工同行
            </Txt>
          </Row>
          {state.routes.map((route, index) => {
            const [label, Icon] = tabs[route.name as TabId];
            const active = index === state.index;
            return (
              <Tap
                label={label}
                key={route.key}
                testID={'tab-' + route.name}
                selected={active}
                onPress={() => select(route)}
                style={{
                  backgroundColor: active ? c.soft : undefined,
                  paddingVertical: 13,
                  paddingHorizontal: 15,
                }}
              >
                <Row gap={15}>
                  <Icon
                    size={21}
                    color={active ? c.accent : c.muted}
                    strokeWidth={active ? 2.2 : 1.8}
                  />
                  <Txt size={16} tone={active ? 'accent' : 'ink'} weight={active ? '700' : '500'}>
                    {label}
                  </Txt>
                </Row>
              </Tap>
            );
          })}
          <View
            style={{
              height: StyleSheet.hairlineWidth,
              backgroundColor: c.line,
              marginVertical: 14,
              marginHorizontal: 10,
            }}
          />
          {(
            [
              ['校园通知', Bell, 'Notices'],
              ['找比赛', Trophy, 'Competitions'],
              ['校园服务', School, 'Services'],
            ] as const
          ).map(([label, Icon, page]) => (
            <Tap
              label={'快捷访问' + label}
              key={page}
              testID={'shortcut-' + page}
              onPress={() => nav.push(page)}
              style={{ paddingHorizontal: 15, paddingVertical: 11 }}
            >
              <Row gap={15}>
                <Icon size={19} color={c.muted} strokeWidth={1.8} />
                <Txt size={15} tone="muted">
                  {label}
                </Txt>
              </Row>
            </Tap>
          ))}
          <View style={{ flex: 1, minHeight: 24 }} />
          <View style={{ paddingHorizontal: 9 }}>
            <WebAccess compact />
            <Txt size={12} tone="muted">
              学生维护 · 非官方
            </Txt>
          </View>
        </ScrollView>
      </View>
    );
  if (typing && descriptors[state.routes[state.index].key].options.tabBarHideOnKeyboard) {
    return null;
  }
  return (
    <View
      style={{
        backgroundColor: c.paper,
        paddingBottom: Math.max(safe.bottom, 6),
        paddingHorizontal: Math.max(10, safe.left, safe.right),
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: c.rim,
      }}
    >
      <Row gap={0} style={{ width: '100%', maxWidth: 560, alignSelf: 'center', alignItems: 'stretch' }}>
        {state.routes.map((route, index) => {
          const active = index === state.index;
          const [label, Icon] = tabs[route.name as TabId];
          return (
            <Tap
              label={label}
              testID={'tab-' + route.name}
              key={route.key}
              selected={active}
              onPress={() => select(route)}
              style={{
                flex: 1,
                minWidth: 0,
                paddingTop: 9,
                paddingBottom: 5,
                borderRadius: 8,
              }}
            >
              <Stack gap={2} style={{ alignItems: 'center' }}>
                {active ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: -9,
                      width: 27,
                      height: 3,
                      borderBottomLeftRadius: 3,
                      borderBottomRightRadius: 3,
                      backgroundColor: c.accent,
                    }}
                  />
                ) : null}
                <Icon size={22} color={active ? c.accent : c.off} strokeWidth={active ? 2.2 : 1.8} />
                <Txt size={11} weight={active ? '700' : '500'} tone={active ? 'accent' : 'off'}>
                  {label}
                </Txt>
              </Stack>
            </Tap>
          );
        })}
      </Row>
    </View>
  );
}
function MainTabs() {
  const { wide } = useWorkspaceLayout();
  return (
    <Tabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarPosition: wide ? 'left' : 'bottom',
      }}
      tabBar={(props) => <Bar {...props} />}
    >
      <Tabs.Screen name="Home" component={Home} />
      <Tabs.Screen name="Library" getComponent={screens.Library} />
      <Tabs.Screen name="Guides" getComponent={screens.Guides} />
      <Tabs.Screen name="Calendar" getComponent={screens.Calendar} />
      <Tabs.Screen name="Mine" getComponent={screens.Mine} />
    </Tabs.Navigator>
  );
}
function Screens() {
  const { state, dark, alert, notify } = useApp();
  const safe = useSafeAreaInsets();
  const c = useColors();
  const base = dark ? DarkTheme : DefaultTheme;
  const navigation = useNavigationContainerRef<Routes>();
  const trackDepth = useBrowserBack(navigation);
  const [ready, setReady] = useState(false);
  const currentTasks = useRef(state.tasks);
  currentTasks.current = state.tasks;
  useEffect(() => {
    if (!ready || !state.onboarded) return;
    return onOpenReminder((taskId) => {
      if (!navigation.isReady()) return;
      if (!currentTasks.current.some((t) => t.id === taskId)) {
        notify('该计划已删除，提醒不再有效。');
        return;
      }
      const route = navigation.getCurrentRoute();
      if (route?.name === 'Editor' && route.params?.taskId === taskId) return;
      navigation.dispatch(StackActions.push('Editor', { taskId }));
    });
  }, [ready, state.onboarded, navigation, notify]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <NavigationContainer
        ref={navigation}
        onReady={() => setReady(true)}
        onStateChange={(next) => {
          trackDepth(next);
          if (alert) notify('');
        }}
        theme={{
          ...base,
          colors: {
            ...base.colors,
            background: c.bg,
            primary: c.accent,
            card: c.paper,
            text: c.ink,
            border: c.border,
          },
        }}
      >
        <Root.Navigator screenOptions={{ headerShown: false }}>
          {!state.onboarded ? (
            <Root.Screen name="Profile" getComponent={screens.ProfileScreen} navigationKey="welcome" />
          ) : (
            <>
              <Root.Screen name="Tabs" component={MainTabs} />
              <Root.Screen
                name="Profile"
                getComponent={screens.ProfileScreen}
                navigationKey="settings"
              />
              <Root.Screen name="Entry" getComponent={screens.Entry} />
              <Root.Screen name="Collection" getComponent={screens.Collection} />
              <Root.Screen name="Editor" getComponent={screens.Editor} />
              <Root.Screen name="Notices" getComponent={screens.Notices} />
              <Root.Screen name="NoticeDetail" getComponent={screens.NoticeDetail} />
              <Root.Screen name="NoticeSettings" getComponent={screens.NoticeSettings} />
              <Root.Screen name="Services" getComponent={screens.Services} />
              <Root.Screen name="Pdf" getComponent={screens.Pdf} />
              <Root.Screen name="Correct" getComponent={screens.Correct} />
              <Root.Screen name="Privacy" getComponent={screens.Privacy} />
              <Root.Screen name="StudyLibrary" getComponent={screens.StudyLibrary} />
              <Root.Screen name="TimedMock" getComponent={screens.TimedMock} />
              <Root.Screen name="TutorSettings" getComponent={screens.TutorSettings} />
              <Root.Screen name="Competitions" getComponent={screens.Competitions} />
              <Root.Screen name="ContestFilters" getComponent={screens.ContestFilters} />
              <Root.Screen name="CampusRaces" getComponent={screens.CampusRaces} />
              <Root.Screen name="Policies" getComponent={screens.Policies} />
              <Root.Screen name="Licenses" getComponent={screens.Licenses} />
            </>
          )}
        </Root.Navigator>
      </NavigationContainer>
      {!!alert && (
        <View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={{
            position: 'absolute',
            bottom: 82 + safe.bottom,
            paddingVertical: 10,
            paddingHorizontal: 17,
            borderRadius: 12,
            alignSelf: 'center',
            backgroundColor: c.ink,
            maxWidth: '90%',
          }}
        >
          <Txt center tone="paper" size={14}>
            {alert}
          </Txt>
        </View>
      )}
    </View>
  );
}
function start(initialize: () => Boot): Boot | 'content' | 'data' {
  try {
    return initialize();
  } catch (error) {
    return error instanceof ContentError ? 'content' : 'data';
  }
}
export function App({
  clock = systemClock,
  initialize = load,
}: {
  clock?: Clock;
  initialize?: () => Boot;
}) {
  const [boot, setBoot] = useState(() => start(initialize));
  return (
    <SafeAreaProvider>
      {typeof boot === 'string' ? (
        <View
          style={{
            flex: 1,
            justifyContent: 'center',
            padding: 32,
            gap: 20,
            backgroundColor: '#F4F7F7',
          }}
        >
          <Text style={{ fontSize: 24, fontWeight: '700', color: '#142F3D' }}>
            {boot === 'content' ? '内容包暂不可用' : '无法读取本机记录'}
          </Text>
          <Text style={{ fontSize: 16, color: '#142F3D' }}>
            {boot === 'content'
              ? '内置资料未通过校验，请重试或安装已核对的版本。'
              : '请检查存储空间并重试。为避免丢失进度，原数据已保留。'}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setBoot(start(initialize))}
            style={{ padding: 15, borderRadius: 12, backgroundColor: '#0759B8' }}
          >
            <Text style={{ color: 'white', textAlign: 'center', fontSize: 16 }}>重试</Text>
          </Pressable>
        </View>
      ) : (
        <Runtime clock={clock} boot={boot}>
          <Screens />
        </Runtime>
      )}
    </SafeAreaProvider>
  );
}
