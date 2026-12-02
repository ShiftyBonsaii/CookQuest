import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { Icon, type IconName } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { useTheme } from '../../lib/theme';

export default function TabsLayout() {
  const t = useTheme();
  const tr = useT();
  const icon = (name: IconName, focused: IconName) =>
    function TabIcon({ color, focused: f }: { color: unknown; focused: boolean }) {
      return <Icon name={f ? focused : name} size={24} color={String(color)} />;
    };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.acc,
        tabBarInactiveTintColor: t.mute,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line, borderTopWidth: 2, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: t.font.heavy, fontSize: 12, paddingBottom: 4 },
        sceneStyle: { backgroundColor: t.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: tr(t.title('recipes')), tabBarIcon: icon('book-outline', 'book') }} />
      <Tabs.Screen name="stash" options={{ title: tr(t.title('stash')), tabBarIcon: icon('cart-outline', 'cart') }} />
      <Tabs.Screen name="stats" options={{ title: tr(t.title('stats')), tabBarIcon: icon('star-outline', 'star') }} />
      <Tabs.Screen name="me" options={{ title: tr(t.title('me')), tabBarIcon: icon('person-outline', 'person') }} />
    </Tabs>
  );
}
