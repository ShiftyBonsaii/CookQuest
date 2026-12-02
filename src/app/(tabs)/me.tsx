import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { Card, Chip, Icon, Input, ProgressBar, Screen, Txt, type IconName } from '../../components/ui';
import { Avatar, useBadges } from '../../components/game';
import { cookingStreak, levelFromXp } from '../../lib/game';
import { BADGES, displayTitle } from '../../lib/shop';
import { dailyTargets, trains } from '../../lib/goals';
import { pickProfilePhoto } from '../../lib/photo';
import { useT } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { useTheme, withSection } from '../../lib/theme';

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

function MeScreen() {
  const t = useTheme();
  const tr = useT();
  const { profile, updateProfile, recipes, cooks, session, syncStatus } = useStore();
  const { level, into, needed } = levelFromXp(profile.xp);
  const [name, setName] = useState(profile.name);
  const [photoMenu, setPhotoMenu] = useState(false);
  const badges = useBadges();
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
          <Avatar size={92} />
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
          style={{ textAlign: 'center', fontFamily: t.font.black, fontSize: 22, backgroundColor: 'transparent', borderColor: 'transparent', minWidth: 200 }}
        />
        <Txt variant="small" style={{ color: t.acc, fontFamily: t.font.heavy }}>
          {tr(displayTitle(profile, badges))} · {tr('game.level', { n: level })}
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
          <Txt variant="small" style={{ color: t.acc, fontFamily: t.font.heavy }}>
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
        <Row icon="storefront-outline" title={tr('shop.title')} sub={tr('me.shopSub', { n: profile.coins })} onPress={() => router.push('/shop')} />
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
      <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 22, marginBottom: 8 }}>
        <Txt variant="h2" style={{ flex: 1 }}>
          {tr('me.badges')}
        </Txt>
        <Txt variant="small">{tr('me.badgeCount', { n: badges.size, total: BADGES.length })}</Txt>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {BADGES.map((b) => {
          const on = badges.has(b.id);
          return (
            <View key={b.id} style={{ width: '31%', flexGrow: 1, alignItems: 'center', gap: 4, padding: 10, borderRadius: t.r(14), backgroundColor: t.card, borderWidth: 2, borderColor: t.line, opacity: on ? 1 : 0.45 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: on ? b.colour : t.surf, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 22 }}>{on ? b.icon : '🔒'}</Text>
              </View>
              <Txt variant="small" style={{ textAlign: 'center', fontFamily: t.font.bold, color: t.ink }}>
                {tr(`badge.${b.id}` as 'badge.master')}
              </Txt>
              <Txt variant="small" style={{ textAlign: 'center', fontSize: 11 }}>
                {tr(`badge.${b.id}.text` as 'badge.master.text')}
              </Txt>
            </View>
          );
        })}
      </View>
      <Pressable onPress={() => router.push('/welcome')} style={{ alignSelf: 'center', marginTop: 10, padding: 8 }}>
        <Txt variant="small" style={{ color: t.acc, textDecorationLine: 'underline' }}>
          {tr('me.intro')}
        </Txt>
      </Pressable>
    </Screen>
  );
}

export default withSection('me', MeScreen);
