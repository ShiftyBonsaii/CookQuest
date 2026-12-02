import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { tap, type IconName } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { useTheme } from '../../lib/theme';

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['book-outline', 'book'],
  stash: ['basket-outline', 'basket'],
  stats: ['stats-chart-outline', 'stats-chart'],
  me: ['person-outline', 'person'],
};

type BarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string } }>;
  emitter: { emit: (e: { type: 'tabPress'; target: string; canPreventDefault: true }) => { defaultPrevented: boolean } };
  navigateToTab: (key: string) => void;
  insets: { bottom: number };
};

/** Dark floating pill; the open tab shows as an accent pill with its name. */
function FloatingTabBar({ state, descriptors, emitter, navigateToTab, insets }: BarProps) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.bg, paddingHorizontal: 20, paddingTop: 6, paddingBottom: Math.max(insets.bottom, 10) + 6 }}>
      <View
        role="tablist"
        style={{
          width: '100%',
          maxWidth: 520,
          alignSelf: 'center',
          height: 68,
          borderRadius: t.r(34),
          backgroundColor: t.night,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 9,
        }}
      >
        {state.routes.map((route, i) => {
          const focused = i === state.index;
          const label = descriptors[route.key]?.options.title ?? route.name;
          const [off, on] = ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
          return (
            <Pressable
              key={route.key}
              role="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                tap();
                const ev = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !ev.defaultPrevented) navigateToTab(route.key);
              }}
              style={{
                height: 50,
                minWidth: 50,
                borderRadius: t.r(25),
                paddingHorizontal: focused ? 18 : 0,
                backgroundColor: focused ? t.acc : 'transparent',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Ionicons name={focused ? on : off} size={focused ? 20 : 22} color={focused ? t.onAcc : t.onNight} />
              {focused ? (
                <Text numberOfLines={1} style={{ fontFamily: t.font.semibold, fontSize: 14, color: t.onAcc }}>
                  {label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const t = useTheme();
  const tr = useT();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...(props as unknown as BarProps)} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: tr(t.title('recipes')) }} />
      <Tabs.Screen name="stash" options={{ title: tr(t.title('stash')) }} />
      <Tabs.Screen name="stats" options={{ title: tr(t.title('stats')) }} />
      <Tabs.Screen name="me" options={{ title: tr(t.title('me')) }} />
    </Tabs>
  );
}
