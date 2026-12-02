import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Icon, Input, ProgressBar, Screen, Txt, type IconName } from '../../components/ui';
import { cookingStreak, levelFromXp, titleForLevel } from '../../lib/game';
import { useStore } from '../../lib/store';
import { FONT, useTheme } from '../../lib/theme';

function Row({ icon, title, sub, onPress }: { icon: IconName; title: string; sub?: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.accSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={t.acc} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt variant="label">{title}</Txt>
        {sub ? <Txt variant="small">{sub}</Txt> : null}
      </View>
      <Icon name="chevron-forward" size={20} color={t.mute} />
    </Pressable>
  );
}

export default function MeScreen() {
  const t = useTheme();
  const { profile, updateProfile, recipes, cooks, session, syncStatus } = useStore();
  const { level, into, needed } = levelFromXp(profile.xp);
  const [name, setName] = useState(profile.name);
  const aiReady = profile.ai.provider === 'gemini' ? !!profile.ai.geminiKey : !!profile.ai.claudeKey;

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 8, marginTop: 10 }}>
        <View
          style={{
            width: 92,
            height: 92,
            borderRadius: 46,
            backgroundColor: t.acc,
            borderWidth: 5,
            borderColor: t.accSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#fff', fontFamily: FONT.black, fontSize: 38 }}>{(profile.name || '?').slice(0, 1).toUpperCase()}</Text>
        </View>
        <Input
          value={name}
          onChangeText={setName}
          onBlur={() => name !== profile.name && updateProfile({ name: name.trim() })}
          placeholder="Your name"
          style={{ textAlign: 'center', fontFamily: FONT.black, fontSize: 22, backgroundColor: 'transparent', borderColor: 'transparent', minWidth: 200 }}
        />
        <Txt variant="small" style={{ color: t.acc, fontFamily: FONT.heavy }}>
          {titleForLevel(level)} · level {level}
        </Txt>
        <View style={{ width: '80%', gap: 4 }}>
          <ProgressBar value={into / needed} />
          <Txt variant="small" style={{ textAlign: 'center' }}>
            {into} / {needed} XP
          </Txt>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        {[
          ['Recipes', recipes.length],
          ['Cooked', cooks.length],
          ['Streak', cookingStreak(cooks)],
          ['Coins', profile.coins],
        ].map(([label, v]) => (
          <Card key={label as string} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4 }}>
            <Txt variant="title">{String(v)}</Txt>
            <Txt variant="small">{label as string}</Txt>
          </Card>
        ))}
      </View>

      <Card style={{ marginTop: 18, paddingVertical: 4 }}>
        <Row icon="sparkles-outline" title="AI helper" sub={aiReady ? `Using ${profile.ai.provider === 'gemini' ? 'Gemini' : 'Claude'}` : 'Not set up yet'} onPress={() => router.push('/settings')} />
        <Row
          icon="cloud-outline"
          title="Sync & account"
          sub={session ? (syncStatus === 'error' ? 'Sync problem, tap to see' : `Signed in as ${session.user.email}`) : 'Only on this device'}
          onPress={() => router.push('/account')}
        />
        <Row icon="color-palette-outline" title="Look & colours" sub="Light, dark and accent colour" onPress={() => router.push({ pathname: '/settings', params: { section: 'look' } })} />
      </Card>
      <Txt variant="small" style={{ textAlign: 'center', marginTop: 18 }}>
        Goals & training, the shop, unlocks and your profile picture are coming in later updates.
      </Txt>
    </Screen>
  );
}
