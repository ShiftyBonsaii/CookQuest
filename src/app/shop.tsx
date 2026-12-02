import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Avatar, useBadges } from '../components/game';
import { Banner, Button, Card, Chip, Icon, Screen, TopBar, Txt } from '../components/ui';
import { useT } from '../lib/i18n';
import { ITEMS, owns, type ShopItem } from '../lib/shop';
import { useStore } from '../lib/store';
import { makeTheme, useTheme, withSection, type Section, type StyleId } from '../lib/theme';
import type { ShopState } from '../lib/types';

const SECTIONS: Section[] = ['recipes', 'stash', 'stats', 'me'];
const STYLES: StyleId[] = ['classic', 'pixel', 'diner'];

/** A small preview of a style: its colours, font and corners. */
function StylePreview({ style }: { style: StyleId }) {
  const t = useTheme();
  const tr = useT();
  const p = makeTheme(t.dark, t.acc, style);
  return (
    <View style={{ height: 74, borderRadius: p.r(14), backgroundColor: p.bg, borderWidth: 2, borderColor: p.line, padding: 10, gap: 6, overflow: 'hidden' }}>
      <Text style={{ fontFamily: p.font.black, fontSize: 17, color: p.ink }}>{tr(p.title('recipes'))}</Text>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <View style={{ backgroundColor: p.acc, borderRadius: p.r(10), paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ fontFamily: p.font.heavy, color: p.onAcc, fontSize: 12 }}>{tr('recipe.startCooking')}</Text>
        </View>
        <View style={{ flex: 1, height: 8, borderRadius: p.r(8), backgroundColor: p.surf, overflow: 'hidden' }}>
          <View style={{ width: '60%', height: '100%', backgroundColor: p.acc }} />
        </View>
      </View>
      {style === 'pixel' ? <Text style={{ position: 'absolute', right: 8, top: 6, fontSize: 26 }}>🏰</Text> : null}
      {style === 'diner' ? <Text style={{ position: 'absolute', right: 8, top: 6, fontSize: 26 }}>🍒</Text> : null}
    </View>
  );
}

function ShopScreen() {
  const t = useTheme();
  const tr = useT();
  const { profile, updateProfile } = useStore();
  const badges = useBadges();
  const shop = profile.shop;
  const [confirm, setConfirm] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const setShop = (patch: Partial<ShopState>) => updateProfile({ shop: { ...profile.shop, ...patch } });
  const has = (item: ShopItem) => owns(profile, item, badges);
  const ownedStyles = STYLES.filter((s) => s === 'classic' || has(ITEMS.find((i) => i.id === `style.${s}`)!));

  const buy = (item: ShopItem) => {
    if (!item.price || profile.coins < item.price) return;
    updateProfile({ coins: profile.coins - item.price, shop: { ...shop, owned: [...shop.owned, item.id] } });
    setConfirm(null);
    setNote(tr('shop.bought', { name: tr(`item.${item.id}` as 'item.confetti') }));
  };

  const BuyButton = ({ item }: { item: ShopItem }) => {
    if (!item.price) return null;
    if (confirm === item.id) {
      return (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Button small kind="ghost" title={tr('common.cancel')} onPress={() => setConfirm(null)} />
          <Button small title={tr('shop.confirm', { n: item.price })} onPress={() => buy(item)} />
        </View>
      );
    }
    const short = item.price - profile.coins;
    return (
      <Button
        small
        kind={short > 0 ? 'secondary' : 'primary'}
        icon="logo-bitcoin"
        title={short > 0 ? tr('shop.needMore', { n: short }) : String(item.price)}
        disabled={short > 0}
        onPress={() => setConfirm(item.id)}
      />
    );
  };

  /** What "using" an owned extra means, and its toggle. */
  const inUse = (item: ShopItem): boolean => {
    switch (item.kind) {
      case 'frame':
        return shop.frame === item.id;
      case 'title':
        return shop.title === item.id;
      case 'confetti':
        return shop.confetti;
      case 'sound':
        return shop.timerSound === 'bell';
      case 'recap':
        return shop.recapStyle === 'comic';
      default:
        return false;
    }
  };
  const toggle = (item: ShopItem) => {
    const on = !inUse(item);
    switch (item.kind) {
      case 'frame':
        return setShop({ frame: on ? item.id : null });
      case 'title':
        return setShop({ title: on ? item.id : null });
      case 'confetti':
        return setShop({ confetti: on });
      case 'sound':
        return setShop({ timerSound: on ? 'bell' : 'beep' });
      case 'recap':
        return setShop({ recapStyle: on ? 'comic' : 'classic' });
    }
  };

  const extras = ITEMS.filter((i) => i.kind !== 'style' && i.price);
  const earned = ITEMS.filter((i) => i.earnedBy);

  const ItemRow = ({ item }: { item: ShopItem }) => {
    const mine = has(item);
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1.5, borderBottomColor: t.line }}>
        {item.kind === 'frame' ? (
          <Avatar size={42} frame={item.id} />
        ) : (
          <View style={{ width: 42, height: 42, borderRadius: t.r(12), backgroundColor: t.surf, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 22, opacity: mine ? 1 : 0.6 }}>{item.icon}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Txt variant="label">{tr(`item.${item.id}` as 'item.confetti')}</Txt>
          <Txt variant="small">
            {item.earnedBy && !mine ? tr('shop.earnBy', { badge: tr(`badge.${item.earnedBy}` as 'badge.master') }) : tr(`item.${item.id}.text` as 'item.confetti.text')}
          </Txt>
        </View>
        {mine ? (
          <Button small kind={inUse(item) ? 'primary' : 'secondary'} icon={inUse(item) ? 'checkmark' : undefined} title={inUse(item) ? tr('shop.inUse') : tr('shop.use')} onPress={() => toggle(item)} />
        ) : item.price ? (
          <BuyButton item={item} />
        ) : (
          <Icon name="lock-closed-outline" size={20} color={t.mute} />
        )}
      </View>
    );
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar
        title={tr('shop.title')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/me'))}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: t.goldSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: t.r(999) }}>
            <Icon name="logo-bitcoin" size={16} color={t.gold} />
            <Text style={{ fontFamily: t.font.black, fontSize: 15, color: t.gold }}>{profile.coins.toLocaleString()}</Text>
          </View>
        }
      />
      <View style={{ gap: 12 }}>
        <Txt variant="small">{tr('shop.intro')}</Txt>
        {note ? <Banner text={note} action={<Button small kind="ghost" title={tr('common.nice')} onPress={() => setNote(null)} style={{ alignSelf: 'flex-start' }} />} /> : null}

        <Txt variant="h2">{tr('shop.styles')}</Txt>
        <Txt variant="small">{tr('shop.stylesText')}</Txt>
        {STYLES.map((s) => {
          const item = ITEMS.find((i) => i.id === `style.${s}`);
          const mine = s === 'classic' || (item && has(item));
          const appUses = shop.appStyle === s;
          return (
            <Card key={s} style={{ gap: 10 }}>
              <StylePreview style={s} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Txt variant="label">{tr(`style.${s}`)}</Txt>
                  <Txt variant="small">{tr(`style.${s}.text`)}</Txt>
                </View>
                {mine ? (
                  <Button small kind={appUses ? 'primary' : 'secondary'} icon={appUses ? 'checkmark' : undefined} title={appUses ? tr('shop.wholeApp') : tr('shop.useEverywhere')} onPress={() => setShop({ appStyle: s, sectionStyles: {} })} />
                ) : item ? (
                  <BuyButton item={item} />
                ) : null}
              </View>
            </Card>
          );
        })}

        {ownedStyles.length > 1 ? (
          <Card style={{ gap: 10 }}>
            <Txt variant="label">{tr('shop.mix')}</Txt>
            <Txt variant="small">{tr('shop.mixText')}</Txt>
            {SECTIONS.map((sec) => (
              <View key={sec} style={{ gap: 6 }}>
                <Txt variant="small" style={{ fontFamily: t.font.bold, color: t.ink }}>
                  {tr(`tab.${sec === 'recipes' ? 'recipes' : sec}` as 'tab.recipes')}
                </Txt>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {ownedStyles.map((s) => {
                    const current = shop.sectionStyles[sec] ?? shop.appStyle;
                    return (
                      <Chip
                        key={s}
                        small
                        label={tr(`style.${s}`)}
                        active={current === s}
                        onPress={() => setShop({ sectionStyles: { ...shop.sectionStyles, [sec]: s === shop.appStyle ? undefined : s } })}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
          </Card>
        ) : null}

        <Txt variant="h2" style={{ marginTop: 8 }}>
          {tr('shop.extras')}
        </Txt>
        <View>
          {extras.map((i) => (
            <ItemRow key={i.id} item={i} />
          ))}
        </View>

        <Txt variant="h2" style={{ marginTop: 8 }}>
          {tr('shop.unlocks')}
        </Txt>
        <Txt variant="small">{tr('shop.unlocksText')}</Txt>
        <View>
          {earned.map((i) => (
            <ItemRow key={i.id} item={i} />
          ))}
        </View>
        <Pressable onPress={() => router.push('/me')} style={{ padding: 8, alignSelf: 'center' }}>
          <Txt variant="small">{tr('shop.howEarn')}</Txt>
        </Pressable>
      </View>
    </Screen>
  );
}

export default withSection('me', ShopScreen);
