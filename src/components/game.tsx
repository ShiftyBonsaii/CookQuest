import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { cookingStreak, levelFromXp, weeklyQuests, type Quest } from '../lib/game';
import { FRAME_COLOURS, displayTitle, earnedBadges, type BadgeId } from '../lib/shop';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { mix, useTheme } from '../lib/theme';
import type { Recipe } from '../lib/types';
import { Icon, ProgressBar, Txt } from './ui';

/** Badges you've earned so far (worked out from your data). */
export function useBadges(): Set<BadgeId> {
  const { profile, recipes, cooks, logs } = useStore();
  return useMemo(() => earnedBadges(profile, recipes, cooks, logs), [profile, recipes, cooks, logs]);
}

/** Your profile picture (or initial) with the picture frame you picked. */
export function Avatar({ size = 92, frame }: { size?: number; frame?: string | null }) {
  const t = useTheme();
  const { profile } = useStore();
  const f = frame === undefined ? profile.shop.frame : frame;
  const ring = f ? FRAME_COLOURS[f] ?? t.accSoft : t.accSoft;
  const border = Math.max(3, Math.round(size / 22));
  return (
    <View style={{ width: size, height: size }}>
      {profile.photo ? (
        <Image source={{ uri: profile.photo }} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: border, borderColor: ring }} />
      ) : (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: t.acc,
            borderWidth: border,
            borderColor: ring,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#fff', fontFamily: t.font.black, fontSize: size * 0.4 }}>{(profile.name || '?').slice(0, 1).toUpperCase()}</Text>
        </View>
      )}
      {f === 'frame.chef' ? <Text style={{ position: 'absolute', top: -size * 0.3, alignSelf: 'center', fontSize: size * 0.4 }}>👨‍🍳</Text> : null}
      {f === 'frame.leaf' ? <Text style={{ position: 'absolute', bottom: -4, left: -4, fontSize: size * 0.3 }}>🌿</Text> : null}
      {f === 'frame.gold' ? <Text style={{ position: 'absolute', top: -4, right: -4, fontSize: size * 0.3 }}>⭐</Text> : null}
    </View>
  );
}

export function GameHeader() {
  const t = useTheme();
  const tr = useT();
  const { profile, cooks } = useStore();
  const badges = useBadges();
  const { level, into, needed } = levelFromXp(profile.xp);
  const streak = cookingStreak(cooks);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 }}>
      <Pressable
        onPress={() => router.push('/me')}
        style={{
          width: 46,
          height: 46,
          borderRadius: t.r(12),
          backgroundColor: t.acc,
          borderBottomWidth: 4,
          borderBottomColor: t.accDark,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: '#fff', fontFamily: t.font.black, fontSize: 20 }}>{level}</Text>
      </Pressable>
      <View style={{ flex: 1, gap: 5 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt variant="small" style={{ color: t.ink }} numberOfLines={1}>
            {tr(displayTitle(profile, badges))}
          </Txt>
          <Txt variant="small" style={{ color: t.ink }}>
            {into} / {needed} XP
          </Txt>
        </View>
        <ProgressBar value={into / needed} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }} accessibilityLabel={`${streak} day cooking streak`}>
        <Icon name="flame" size={20} color={streak ? t.xp : t.mute} />
        <Text style={{ fontFamily: t.font.black, fontSize: 17, color: streak ? t.xp : t.mute }}>{streak}</Text>
      </View>
      <Pressable
        onPress={() => router.push('/shop')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.goldSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: t.r(999) }}
        accessibilityLabel={`${profile.coins} coins, open the shop`}
      >
        <Icon name="logo-bitcoin" size={16} color={t.gold} />
        <Text style={{ fontFamily: t.font.black, fontSize: 15, color: t.gold }}>{profile.coins.toLocaleString()}</Text>
      </Pressable>
    </View>
  );
}

export function QuestCard({ q }: { q: Quest }) {
  const t = useTheme();
  const tr = useT();
  const icon = q.icon === 'star' ? 'star-outline' : q.icon === 'flame' ? 'flame-outline' : 'book-outline';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: t.r(16),
        borderWidth: 2,
        borderBottomWidth: 5,
        borderColor: t.line,
        backgroundColor: t.card,
        opacity: q.done ? 0.7 : 1,
      }}
    >
      <View style={{ width: 38, height: 38, borderRadius: t.r(10), backgroundColor: t.accSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={q.done ? 'checkmark' : icon} size={20} color={t.acc} />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Txt variant="label" style={{ textDecorationLine: q.done ? 'line-through' : 'none' }}>
          {tr(`quest.${q.key}` as 'quest.cook-3')}
        </Txt>
        <ProgressBar value={q.progress / q.goal} color={q.done ? t.good : t.good} height={8} />
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontFamily: t.font.black, color: t.xp, fontSize: 13 }}>+{q.xp} XP</Text>
        <Text style={{ fontFamily: t.font.black, color: t.gold, fontSize: 13 }}>+{q.coins} {tr('game.coins')}</Text>
      </View>
    </View>
  );
}

export function Quests() {
  const { recipes, cooks } = useStore();
  const quests = weeklyQuests(recipes, cooks).sort((a, b) => Number(a.done) - Number(b.done));
  return (
    <View style={{ gap: 8 }}>
      {quests.slice(0, 2).map((q) => (
        <QuestCard key={q.id} q={q} />
      ))}
    </View>
  );
}

const TINTS = ['#f6d9cc', '#d3e3f3', '#f3e3b0', '#e6dcd0', '#d6ecd9', '#ead6ef', '#f5d5dc'];

export function tintFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length];
}

/** Recipe picture: the page's photo if we have one, else an emoji on a plate. */
export function RecipeArt({ recipe, height = 120, plate = 84 }: { recipe: Pick<Recipe, 'id' | 'emoji' | 'imageUrl'>; height?: number; plate?: number }) {
  const t = useTheme();
  const tint = t.dark ? mix(tintFor(recipe.id), '#121211', 0.6) : tintFor(recipe.id);
  if (recipe.imageUrl) {
    return <Image source={{ uri: recipe.imageUrl }} style={{ width: '100%', height, backgroundColor: tint }} resizeMode="cover" />;
  }
  return (
    <View style={{ height, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: plate,
          height: plate,
          borderRadius: plate / 2,
          backgroundColor: t.dark ? '#2a2927' : '#fbfaf8',
          borderWidth: 4,
          borderColor: t.dark ? '#3a3835' : '#ffffff',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOpacity: 0.12,
          shadowRadius: 6,
          shadowOffset: { width: 4, height: 4 },
          elevation: 3,
        }}
      >
        <Text style={{ fontSize: plate * 0.5 }}>{recipe.emoji || '🍽️'}</Text>
      </View>
    </View>
  );
}
