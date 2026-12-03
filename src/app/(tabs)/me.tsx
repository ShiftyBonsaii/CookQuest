import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { Card, Chip, Icon, Input, ProgressBar, Screen, Txt, type IconName } from '../../components/ui';
import { Avatar, useBadges, useQuests } from '../../components/game';
import { cookingStreak, levelFromXp } from '../../lib/game';
import { BADGES, displayTitle, unclaimedLevels } from '../../lib/shop';
import { dailyTargets, trains } from '../../lib/goals';
import { pickProfilePhoto } from '../../lib/photo';
import { useT } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { useTheme, withSection } from '../../lib/theme';

function Row({ icon, title, sub, onPress, hi, first }: { icon: IconName; title: string; sub?: string; onPress: () => void; hi?: boolean; first?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderTopWidth: first ? 0 : 1, borderTopColor: t.line, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ width: 40, height: 40, borderRadius: t.r(20), backgroundColor: hi ? t.acc : t.surf, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={19} color={hi ? t.onAcc : t.ink} />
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
  const { profile, updateProfile, recipes, cooks, session, syncStatus, family } = useStore();
  const { level, into, needed } = levelFromXp(profile.xp);
  const [name, setName] = useState(profile.name);
  const [photoMenu, setPhotoMenu] = useState(false);
  const badges = useBadges();
  const quests = useQuests();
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
  const toClaim = unclaimedLevels(profile).length;
  const aiReady = profile.ai.provider === 'gemini' ? !!profile.ai.geminiKey : !!profile.ai.claudeKey;

  return (
    <Screen>
      <Card style={{ gap: 14, marginTop: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable onPress={() => setPhotoMenu((x) => !x)} accessibilityLabel={tr('me.photo')}>
            <Avatar size={72} />
            <View style={{ position: 'absolute', right: -4, bottom: -4, width: 30, height: 30, borderRadius: 15, backgroundColor: t.night, borderWidth: 2, borderColor: t.card, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="camera-outline" size={14} color={t.onNight} />
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Input
              value={name}
              onChangeText={setName}
              onBlur={() => name !== profile.name && updateProfile({ name: name.trim() })}
              placeholder={tr('me.namePh')}
              style={{ fontFamily: t.font.semibold, fontSize: 22, backgroundColor: 'transparent', borderColor: 'transparent', paddingHorizontal: 0, paddingVertical: 2 }}
            />
            <Txt variant="small">
              {tr(displayTitle(profile, badges))} · {tr('game.level', { n: level })}
            </Txt>
          </View>
        </View>
        {photoMenu ? (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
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
        <Pressable onPress={() => router.push('/levels')} accessibilityLabel={tr('levels.title')} style={{ gap: 6 }}>
          <ProgressBar value={into / needed} height={12} />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Txt variant="small" style={{ flex: 1 }}>
              {into} / {needed} XP
            </Txt>
            <Txt variant="small" style={{ color: t.accInk, fontFamily: t.font.semibold }}>
              {tr('levels.title')}
            </Txt>
            <Icon name="chevron-forward" size={14} color={t.accInk} />
          </View>
        </Pressable>
      </Card>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {(
          [
            [tr('me.recipes'), recipes.length, t.card, t.ink, t.mute],
            [tr('me.cooked'), cooks.length, t.card, t.ink, t.mute],
            [tr('me.streak'), cookingStreak(cooks), t.acc2, t.onAcc2, t.onAcc2],
            [tr('me.coins'), profile.coins, t.night, t.acc, t.nightMute],
          ] as [string, number, string, string, string][]
        ).map(([label, v, bg, fg, sub]) => (
          <Pressable
            key={label}
            onPress={label === tr('me.coins') ? () => router.push('/shop') : undefined}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderRadius: t.r(20), backgroundColor: bg }}
          >
            <Text style={{ fontFamily: t.font.display, fontSize: 26, color: fg }}>{String(v)}</Text>
            <Text numberOfLines={1} style={{ fontFamily: t.font.regular, fontSize: 11, color: sub, opacity: label === tr('me.streak') ? 0.8 : 1 }}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      {(() => {
        const done = quests.filter((q) => q.done).length;
        const daily = quests.find((q) => q.period === 'daily');
        return (
          <Pressable
            onPress={() => router.push('/quests')}
            accessibilityLabel={tr('quests.title')}
            style={({ pressed }) => ({ marginTop: 10, backgroundColor: t.card, borderRadius: t.r(24), padding: 14, gap: 10, opacity: pressed ? 0.8 : 1 })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.acc2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="flag-outline" size={19} color={t.onAcc2} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="label">{tr('quests.title')}</Txt>
                <Txt variant="small" numberOfLines={1}>
                  {daily ? `${tr(`quest.${daily.key}` as 'quest.cook-3')}${daily.done ? ' ✓' : ''}` : ''}
                </Txt>
              </View>
              <Text style={{ fontFamily: t.font.display, fontSize: 20, color: t.ink }}>
                {done}/{quests.length}
              </Text>
              <Icon name="chevron-forward" size={18} color={t.mute} />
            </View>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: t.surf, overflow: 'hidden' }}>
              <View style={{ width: `${(done / Math.max(1, quests.length)) * 100}%`, height: '100%', backgroundColor: t.acc2, borderRadius: 4 }} />
            </View>
          </Pressable>
        );
      })()}

      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 8 }}>
        <Txt variant="h2" style={{ flex: 1 }}>
          {tr('me.about')}
        </Txt>
        <Pressable onPress={() => router.push('/about')} hitSlop={8}>
          <Txt variant="small" style={{ color: t.accInk, fontFamily: t.font.heavy }}>
            {tr('me.edit')}
          </Txt>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {facts.map(([k, v, to]) => (
          <Pressable
            key={k}
            onPress={() => router.push(to as '/goal')}
            style={{ width: '48%', flexGrow: 1, backgroundColor: t.card, borderRadius: t.r(20), paddingVertical: 12, paddingHorizontal: 14 }}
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
        <Row
          first
          hi={toClaim > 0}
          icon="trophy-outline"
          title={tr('levels.title')}
          sub={toClaim ? tr('levels.toClaim', { n: toClaim }) : tr('levels.sub')}
          onPress={() => router.push('/levels')}
        />
        <Row hi={!toClaim} icon="storefront-outline" title={tr('shop.title')} sub={tr('me.shopSub', { n: profile.coins })} onPress={() => router.push('/shop')} />
        <Row
          icon="people-outline"
          title={tr('family.title')}
          sub={family ? tr('family.rowIn', { name: family.name, n: family.members.length }) : tr('family.rowSub')}
          onPress={() => router.push('/family')}
        />
        <Row icon="barbell-outline" title={tr('goal.title')} sub={tr(`goal.${g.type}`)} onPress={() => router.push('/goal')} />
        <Row icon="sparkles-outline" title={tr('me.ai')} sub={aiReady ? tr('me.aiUsing', { name: profile.ai.provider === 'gemini' ? 'Gemini' : 'Claude' }) : tr('me.aiNotSet')} onPress={() => router.push('/settings')} />
        <Row
          icon="cloud-outline"
          title={tr('me.sync')}
          sub={session ? (syncStatus === 'error' ? tr('me.syncProblem') : tr('me.signedInAs', { email: session.user.email ?? '' })) : tr('me.onlyDevice')}
          onPress={() => router.push('/account')}
        />
        <Row icon="settings-outline" title={tr('me.look')} sub={tr('me.lookSub')} onPress={() => router.push({ pathname: '/settings', params: { section: 'look' } })} />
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
            <View key={b.id} style={{ width: '31%', flexGrow: 1, alignItems: 'center', gap: 4, padding: 12, borderRadius: t.r(20), backgroundColor: t.card, opacity: on ? 1 : 0.45 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: on ? t.acc : t.surf, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={b.icon} size={20} color={on ? t.onAcc : t.mute} />
              </View>
              <Txt variant="small" style={{ textAlign: 'center', fontFamily: t.font.semibold, color: t.ink }}>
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
        <Txt variant="small" style={{ color: t.accInk, textDecorationLine: 'underline' }}>
          {tr('me.intro')}
        </Txt>
      </Pressable>
    </Screen>
  );
}

export default withSection('me', MeScreen);
