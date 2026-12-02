import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { Card, Chip, Icon, Input, ProgressBar, Screen, Txt, type IconName } from '../../components/ui';
import { cookingStreak, levelFromXp, titleForLevel } from '../../lib/game';
import { dailyTargets, trains } from '../../lib/goals';
import { pickProfilePhoto } from '../../lib/photo';
import { useT } from '../../lib/i18n';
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
  const tr = useT();
  const { profile, updateProfile, recipes, cooks, session, syncStatus } = useStore();
  const { level, into, needed } = levelFromXp(profile.xp);
  const [name, setName] = useState(profile.name);
  const [photoMenu, setPhotoMenu] = useState(false);
  const targets = dailyTargets(profile);
  const g = profile.goal;
  const a = profile.about;
  const choosePhoto = async (src: 'camera' | 'library') => {
    setPhotoMenu(false);
    try {
      const photo = await pickProfilePhoto(src);
      if (photo) updateProfile({ photo });
    } catch {
      // cancelled or not allowed: nothing to do
    }
  };
  const facts: [string, string, string][] = [
    [tr('me.fact.goal'), g.type === 'own' && g.ownText ? g.ownText : tr(`goal.${g.type}`), '/goal'],
    [tr('me.fact.training'), !trains(g) ? tr('me.fact.none') : `${g.training.map((x) => tr(`sport.${x}` as 'sport.gym')).join(', ') || tr('me.fact.some')}, ${g.daysPerWeek}× ${tr('me.fact.week')}`, '/goal'],
    [tr('me.fact.targets'), `${targets.rest.kcal.toLocaleString()} kcal · ${targets.rest.protein} g`, '/goal'],
    [tr('about.diet'), a.diet || tr('me.fact.everything'), '/about'],
    [tr('about.allergies'), a.allergies || tr('me.fact.none'), '/about'],
    [tr('about.dislikes'), a.dislikes || '–', '/about'],
    [tr('about.kitchen'), a.kitchen || '–', '/about'],
  ];
  const aiReady = profile.ai.provider === 'gemini' ? !!profile.ai.geminiKey : !!profile.ai.claudeKey;

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 8, marginTop: 10 }}>
        <Pressable onPress={() => setPhotoMenu((x) => !x)} accessibilityLabel={tr('me.photo')}>
          {profile.photo ? (
            <Image source={{ uri: profile.photo }} style={{ width: 92, height: 92, borderRadius: 46, borderWidth: 4, borderColor: t.accSoft }} />
          ) : (
            <View
              style={{
                width: 92,
                height: 92,
                borderRadius: 46,
                backgroundColor: t.acc,
                borderWidth: 4,
                borderColor: t.accSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontFamily: FONT.black, fontSize: 38 }}>{(profile.name || '?').slice(0, 1).toUpperCase()}</Text>
            </View>
          )}
          <View style={{ position: 'absolute', right: -2, bottom: -2, width: 30, height: 30, borderRadius: 15, backgroundColor: t.card, borderWidth: 2, borderColor: t.line, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="camera-outline" size={15} color={t.ink} />
          </View>
        </Pressable>
        {photoMenu ? (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {Platform.OS !== 'web' ? <Chip small label={tr('me.takePhoto')} onPress={() => choosePhoto('camera')} /> : null}
            <Chip small label={tr('me.choosePhoto')} onPress={() => choosePhoto('library')} />
            {profile.photo ? (
              <Chip
                small
                label={tr('me.removePhoto')}
                onPress={() => {
                  updateProfile({ photo: null });
                  setPhotoMenu(false);
                }}
              />
            ) : null}
          </View>
        ) : null}
        <Input
          value={name}
          onChangeText={setName}
          onBlur={() => name !== profile.name && updateProfile({ name: name.trim() })}
          placeholder={tr('me.namePh')}
          style={{ textAlign: 'center', fontFamily: FONT.black, fontSize: 22, backgroundColor: 'transparent', borderColor: 'transparent', minWidth: 200 }}
        />
        <Txt variant="small" style={{ color: t.acc, fontFamily: FONT.heavy }}>
          {tr(titleForLevel(level))} · {tr('game.level', { n: level })}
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
          [tr('me.recipes'), recipes.length],
          [tr('me.cooked'), cooks.length],
          [tr('me.streak'), cookingStreak(cooks)],
          [tr('me.coins'), profile.coins],
        ].map(([label, v]) => (
          <Card key={label as string} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 4 }}>
            <Txt variant="title">{String(v)}</Txt>
            <Txt variant="small">{label as string}</Txt>
          </Card>
        ))}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 8 }}>
        <Txt variant="h2" style={{ flex: 1 }}>
          {tr('me.about')}
        </Txt>
        <Pressable onPress={() => router.push('/about')} hitSlop={8}>
          <Txt variant="small" style={{ color: t.acc, fontFamily: FONT.heavy }}>
            {tr('me.edit')}
          </Txt>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {facts.map(([k, v, to]) => (
          <Pressable
            key={k}
            onPress={() => router.push(to as '/goal')}
            style={{ width: '48%', flexGrow: 1, backgroundColor: t.card, borderWidth: 2, borderColor: t.line, borderRadius: 14, padding: 10 }}
          >
            <Txt variant="small">{k}</Txt>
            <Txt variant="label" numberOfLines={2}>
              {v}
            </Txt>
          </Pressable>
        ))}
      </View>
      <Txt variant="small" style={{ marginTop: 8 }}>
        {tr('me.aboutUse')}
      </Txt>

      <Card style={{ marginTop: 18, paddingVertical: 4 }}>
        <Row icon="barbell-outline" title={tr('goal.title')} sub={tr(`goal.${g.type}`)} onPress={() => router.push('/goal')} />
        <Row icon="sparkles-outline" title={tr('me.ai')} sub={aiReady ? tr('me.aiUsing', { name: profile.ai.provider === 'gemini' ? 'Gemini' : 'Claude' }) : tr('me.aiNotSet')} onPress={() => router.push('/settings')} />
        <Row
          icon="cloud-outline"
          title={tr('me.sync')}
          sub={session ? (syncStatus === 'error' ? tr('me.syncProblem') : tr('me.signedInAs', { email: session.user.email ?? '' })) : tr('me.onlyDevice')}
          onPress={() => router.push('/account')}
        />
        <Row icon="color-palette-outline" title={tr('me.look')} sub={tr('me.lookSub')} onPress={() => router.push({ pathname: '/settings', params: { section: 'look' } })} />
      </Card>
      <Txt variant="small" style={{ textAlign: 'center', marginTop: 18 }}>
        {tr('me.later')}
      </Txt>
      <Pressable onPress={() => router.push('/welcome')} style={{ alignSelf: 'center', marginTop: 10, padding: 8 }}>
        <Txt variant="small" style={{ color: t.acc, textDecorationLine: 'underline' }}>
          {tr('me.intro')}
        </Txt>
      </Pressable>
    </Screen>
  );
}
