import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Platform, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { allQuests, cookingStreak, levelFromXp, type Quest } from '../lib/game';
import { FRAME_COLOURS, displayTitle, earnedBadges, type BadgeId } from '../lib/shop';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { mix, textOn, useTheme } from '../lib/theme';
import type { Recipe } from '../lib/types';
import { pickFoodPhoto } from '../lib/photo';
import { Chip, Coin, Icon, ProgressBar, Txt, type IconName } from './ui';

const FRAME_ICONS: Record<string, IconName> = { 'frame.chef': 'restaurant', 'frame.leaf': 'leaf', 'frame.gold': 'star' };

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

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
  const ring = f ? FRAME_COLOURS[f] ?? t.acc : t.acc;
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
            backgroundColor: t.acc2,
            borderWidth: border,
            borderColor: ring,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: t.onAcc2, fontFamily: t.font.bold, fontSize: size * 0.38 }}>{(profile.name || '?').slice(0, 1).toUpperCase()}</Text>
        </View>
      )}
      {f && FRAME_ICONS[f] && size >= 40 ? (
        <View
          style={{
            position: 'absolute',
            top: -2,
            left: -2,
            width: size * 0.36,
            height: size * 0.36,
            borderRadius: size * 0.18,
            backgroundColor: ring,
            borderWidth: 2,
            borderColor: t.card,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={FRAME_ICONS[f]} size={size * 0.18} color={textOn(ring)} />
        </View>
      ) : null}
    </View>
  );
}

/** Level, XP, streak and coins. `onPhoto` draws it in white for use over a photo. */
export function GameHeader({ onPhoto, right }: { onPhoto?: boolean; right?: React.ReactNode }) {
  const t = useTheme();
  const tr = useT();
  const { profile, cooks } = useStore();
  const badges = useBadges();
  const { level, into, needed } = levelFromXp(profile.xp);
  const streak = cookingStreak(cooks);
  const ink = onPhoto ? '#ffffff' : t.ink;
  const mute = onPhoto ? 'rgba(255,255,255,0.85)' : t.mute;
  // A soft shadow keeps white text readable on light photos.
  const shadow = onPhoto ? { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } } : null;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={() => router.push('/me')} accessibilityLabel={tr('tab.me')}>
          <Avatar size={44} />
        </Pressable>
        <Pressable onPress={() => router.push('/levels')} style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[{ fontFamily: t.font.regular, fontSize: 12, color: mute }, shadow]}>
            {tr(displayTitle(profile, badges))}
          </Text>
          <Text numberOfLines={1} style={[{ fontFamily: t.font.semibold, fontSize: 15, color: ink }, shadow]}>
            {cap(tr('game.level', { n: level }))}
          </Text>
        </Pressable>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 44, paddingHorizontal: 12, borderRadius: t.r(22), backgroundColor: onPhoto ? 'rgba(0,0,0,0.35)' : t.card }}
          accessibilityLabel={`${streak} day cooking streak`}
        >
          <Icon name="flame" size={18} color={streak ? (onPhoto ? '#ffb46b' : t.xp) : mute} />
          <Text style={{ fontFamily: t.font.semibold, fontSize: 14, color: ink }}>{streak}</Text>
        </View>
        <Pressable
          onPress={() => router.push('/shop')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 14, borderRadius: t.r(22), backgroundColor: onPhoto ? '#ffffff' : t.card }}
          accessibilityLabel={`${profile.coins} ${tr('game.coins')}`}
        >
          <Coin size={18} />
          <Text style={{ fontFamily: t.font.semibold, fontSize: 14, color: onPhoto ? '#1c1c1c' : t.ink }}>{profile.coins.toLocaleString()}</Text>
        </Pressable>
        {right}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <ProgressBar value={into / needed} height={8} />
        </View>
        <Text style={[{ fontFamily: t.font.regular, fontSize: 12, color: mute }, shadow]}>
          {into} / {needed} XP
        </Text>
      </View>
    </View>
  );
}

export function QuestCard({ q }: { q: Quest }) {
  const t = useTheme();
  const tr = useT();
  const icon = ({ star: 'star-outline', flame: 'flame-outline', book: 'book-outline', leaf: 'leaf-outline', calendar: 'calendar-outline' } as const)[q.icon];
  const left = q.endsAt - Date.now();
  const leftText = left < 86400000 ? tr('quests.hoursLeft', { n: Math.max(1, Math.ceil(left / 3600000)) }) : tr('quests.daysLeft', { n: Math.ceil(left / 86400000) });
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: t.r(24),
        backgroundColor: t.card,
        opacity: q.done ? 0.7 : 1,
      }}
    >
      <View style={{ width: 40, height: 40, borderRadius: t.r(20), backgroundColor: q.done ? t.acc : t.acc2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={q.done ? 'checkmark' : icon} size={19} color={q.done ? t.onAcc : t.onAcc2} />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <Txt variant="label" style={{ textDecorationLine: q.done ? 'line-through' : 'none' }}>
          {tr(`quest.${q.key}` as 'quest.cook-3')}
        </Txt>
        <ProgressBar value={q.progress / q.goal} height={8} />
        <Text style={{ fontFamily: t.font.regular, color: t.mute, fontSize: 11 }}>
          {q.progress} / {q.goal}
          {q.done ? '' : ` · ${leftText}`}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontFamily: t.font.semibold, color: t.ink, fontSize: 13 }}>+{q.xp} XP</Text>
        <Text style={{ fontFamily: t.font.regular, color: t.mute, fontSize: 12 }}>+{q.coins} {tr('game.coins')}</Text>
      </View>
    </View>
  );
}

/** All current quests (daily, weekly, monthly). */
export function useQuests(): Quest[] {
  const { recipes, cooks } = useStore();
  return useMemo(() => allQuests(recipes, cooks), [recipes, cooks]);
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
        <Icon name="restaurant-outline" size={plate * 0.42} color={t.mute} />
      </View>
    </View>
  );
}

/** Darkens the bottom of a photo so white text on it stays readable. */
export function Shade({ height = 200 }: { height?: number | `${number}%` }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.72)']}
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height }}
    />
  );
}

/** A recipe's photo (or emoji plate) filling a box, with text laid over its darkened bottom. */
export function PhotoPanel({
  recipe,
  height,
  radius = 28,
  style,
  children,
  topInset = 0,
}: {
  recipe: Pick<Recipe, 'id' | 'emoji' | 'imageUrl'>;
  height: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
  topInset?: number;
}) {
  const t = useTheme();
  const tint = mix(tintFor(recipe.id), '#2b2724', t.dark ? 0.75 : 0.55);
  return (
    <View style={[{ height, borderRadius: t.r(radius), overflow: 'hidden', backgroundColor: tint }, style]}>
      {recipe.imageUrl ? (
        <Image source={{ uri: recipe.imageUrl }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} resizeMode="cover" />
      ) : (
        <View style={{ position: 'absolute', left: 0, right: 0, top: topInset, bottom: height * 0.5, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="restaurant-outline" size={Math.min(72, (height - topInset) * 0.2)} color="rgba(255,255,255,0.75)" />
        </View>
      )}
      <Shade height={Math.min(height, Math.max(140, height * 0.6))} />
      {recipe.imageUrl && topInset ? (
        // Darkens the top a little, so the buttons and the phone's clock show on light photos.
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0)']}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, height: topInset + 60 }}
        />
      ) : null}
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>{children}</View>
    </View>
  );
}

/** Camera / gallery / remove choices for a photo of your own food. */
export function FoodPhotoMenu({ onPhoto, onRemove }: { onPhoto: (dataUri: string) => void; onRemove?: () => void }) {
  const tr = useT();
  const choose = async (src: 'camera' | 'library') => {
    try {
      const photo = await pickFoodPhoto(src);
      if (photo) onPhoto(photo);
    } catch {
      // cancelled or not allowed: nothing to do
    }
  };
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      {Platform.OS !== 'web' ? <Chip small label={tr('me.takePhoto')} onPress={() => choose('camera')} /> : null}
      <Chip small label={tr('me.choosePhoto')} onPress={() => choose('library')} />
      {onRemove ? <Chip small label={tr('me.removePhoto')} onPress={onRemove} /> : null}
    </View>
  );
}
