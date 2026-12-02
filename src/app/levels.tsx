import { router } from 'expo-router';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useBadges } from '../components/game';
import { Banner, Button, Card, Icon, ProgressBar, Screen, TopBar, Txt } from '../components/ui';
import { levelFromXp, xpToReach } from '../lib/game';
import { useT } from '../lib/i18n';
import { MAX_LEVEL, claimLevel, levelClaimId, levelReward, owns } from '../lib/shop';
import { useStore } from '../lib/store';
import { useTheme, withSection } from '../lib/theme';

/** Every level and what it gives you. Reached levels can be claimed here. */
function LevelsScreen() {
  const t = useTheme();
  const tr = useT();
  const { profile, updateProfile } = useStore();
  const badges = useBadges();
  const { level, into, needed } = levelFromXp(profile.xp);
  const [note, setNote] = useState<string | null>(null);
  const last = Math.max(MAX_LEVEL, level);
  const levels = Array.from({ length: last - 1 }, (_, i) => i + 2);

  const claim = (l: number) => {
    const res = claimLevel(profile, l, badges);
    if (!res) return;
    updateProfile(res.patch);
    const r = levelReward(l);
    const parts = [tr('levels.coins', { n: r.coins })];
    if (r.item) parts.push(res.refund ? tr('levels.alreadyOwn', { n: res.refund }) : tr(`item.${r.item.id}` as 'item.confetti'));
    setNote(tr('levels.got', { n: l, what: parts.join(' + ') }));
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr('levels.title')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/me'))} />
      <View style={{ gap: 12 }}>
        <View style={{ backgroundColor: t.night, borderRadius: t.r(24), padding: 18, gap: 10 }}>
          <Text style={{ fontFamily: t.font.regular, fontSize: 13, color: t.nightMute }}>{tr('levels.youAreHere')}</Text>
          <Text style={{ fontFamily: t.font.display, fontSize: 40, lineHeight: 44, color: t.acc, textTransform: 'uppercase' }}>{tr('game.level', { n: level })}</Text>
          <ProgressBar value={into / needed} height={10} />
          <Text style={{ fontFamily: t.font.regular, fontSize: 12, color: t.nightMute }}>{tr('cook.toLevel', { into, needed, n: level + 1 })}</Text>
        </View>
        <Txt variant="small">{tr('levels.how')}</Txt>
        {note ? <Banner text={note} /> : null}

        {levels.map((l) => {
          const r = levelReward(l);
          const reached = l <= level;
          const claimed = profile.claimedQuests.includes(levelClaimId(l));
          const next = l === level + 1;
          return (
            <View key={l} style={{ flexDirection: 'row', gap: 12, alignItems: 'stretch' }}>
              <View style={{ width: 44, alignItems: 'center' }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: reached ? t.acc : next ? t.acc2 : t.card,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontFamily: t.font.display, fontSize: 18, color: reached ? t.onAcc : next ? t.onAcc2 : t.mute }}>{l}</Text>
                </View>
                {l < last ? <View style={{ flex: 1, width: 3, minHeight: 12, backgroundColor: reached ? t.acc : t.line, marginTop: 4, borderRadius: 2 }} /> : null}
              </View>
              <Card style={{ flex: 1, gap: 8, opacity: reached || next ? 1 : 0.6, marginBottom: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Txt variant="label" style={{ flex: 1 }}>
                    {tr('game.level', { n: l }).replace(/^./, (c) => c.toUpperCase())}
                  </Txt>
                  <Txt variant="small">{tr('levels.xpTotal', { xp: xpToReach(l).toLocaleString() })}</Txt>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.surf, borderRadius: t.r(12), paddingHorizontal: 10, paddingVertical: 4 }}>
                    <Icon name="logo-bitcoin" size={14} color={t.gold} />
                    <Txt variant="small" style={{ color: t.ink }}>
                      {tr('levels.coins', { n: r.coins })}
                    </Txt>
                  </View>
                  {r.milestone !== 'none' ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.night, borderRadius: t.r(12), paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Icon name="star" size={13} color={t.acc} />
                      <Txt variant="small" style={{ color: t.onNight }}>
                        {tr(r.milestone === 'big' ? 'levels.bigBonus' : 'levels.bonus')}
                      </Txt>
                    </View>
                  ) : null}
                  {r.item ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: t.acc2, borderRadius: t.r(12), paddingHorizontal: 10, paddingVertical: 4 }}>
                      <Icon name="gift-outline" size={14} color={t.onAcc2} />
                      <Txt variant="small" style={{ color: t.onAcc2 }}>
                        {tr(`item.${r.item.id}` as 'item.confetti')}
                        {!claimed && owns(profile, r.item, badges) && r.item.price ? ` · ${tr('levels.owned')}` : ''}
                      </Txt>
                    </View>
                  ) : null}
                </View>
                {reached ? (
                  claimed ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Icon name="checkmark-circle" size={18} color={t.mute} />
                      <Txt variant="small">{tr('levels.claimed')}</Txt>
                    </View>
                  ) : (
                    <Button small title={tr('levels.claim')} icon="gift-outline" onPress={() => claim(l)} style={{ alignSelf: 'flex-start' }} />
                  )
                ) : null}
              </Card>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

export default withSection('me', LevelsScreen);
