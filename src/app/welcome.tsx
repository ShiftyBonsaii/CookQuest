import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Icon, Option, Txt, type IconName } from '../components/ui';
import { LANGUAGES, useT, type TKey } from '../lib/i18n';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

const SLIDES: { icon: IconName; title: TKey; text: TKey }[] = [
  { icon: 'book-outline', title: 'intro.1.title', text: 'intro.1.text' },
  { icon: 'sparkles-outline', title: 'intro.2.title', text: 'intro.2.text' },
  { icon: 'timer-outline', title: 'intro.3.title', text: 'intro.3.text' },
  { icon: 'trophy-outline', title: 'intro.4.title', text: 'intro.4.text' },
  { icon: 'key-outline', title: 'intro.5.title', text: 'intro.5.text' },
];

export default function Welcome() {
  const t = useTheme();
  const tr = useT();
  const { prefs, updatePrefs } = useStore();
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;
  const s = SLIDES[i];

  const finish = (then?: '/settings' | '/account') => {
    updatePrefs({ seenIntro: true });
    if (router.canGoBack()) router.back();
    else router.replace('/');
    if (then) setTimeout(() => router.push(then), 50);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', padding: 14 }}>
          {!last ? (
            <Pressable onPress={() => finish()} hitSlop={10}>
              <Txt variant="label" style={{ color: t.mute }}>
                {tr('intro.skip')}
              </Txt>
            </Pressable>
          ) : (
            <View style={{ height: 20 }} />
          )}
        </View>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 18, justifyContent: 'center' }}>
          <View
            style={{
              alignSelf: 'center',
              width: 132,
              height: 132,
              borderRadius: 66,
              backgroundColor: t.acc,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 8,
            }}
          >
            <Icon name={s.icon} size={58} color={t.onAcc} />
          </View>
          <Txt variant="h1" style={{ textAlign: 'center' }}>
            {tr(s.title)}
          </Txt>
          <Txt variant="mute" style={{ textAlign: 'center', fontSize: 17, lineHeight: 25 }}>
            {tr(s.text)}
          </Txt>
          {i === 0 ? (
            <View style={{ gap: 8, marginTop: 10 }}>
              <Txt variant="label" style={{ textAlign: 'center' }}>
                {tr('intro.language')}
              </Txt>
              {[{ label: tr('settings.langAuto'), value: 'system' as const }, ...LANGUAGES].map((o) => (
                <Option key={o.value} title={o.label} on={(prefs.language ?? 'system') === o.value} onPress={() => updatePrefs({ language: o.value })} />
              ))}
            </View>
          ) : null}
          {i === 3 ? (
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: t.card, borderRadius: t.r(18), padding: 14 }}>
              <Icon name="arrow-up-circle-outline" size={22} color={t.ink} />
              <Txt variant="small" style={{ flex: 1 }}>
                {tr('intro.tipTop')}
              </Txt>
            </View>
          ) : null}
          {last ? (
            <View style={{ gap: 10, marginTop: 10 }}>
              <Button kind="secondary" icon="sparkles-outline" title={tr('intro.setupAI')} onPress={() => finish('/settings')} />
              <Button kind="secondary" icon="cloud-outline" title={tr('intro.sync')} onPress={() => finish('/account')} />
            </View>
          ) : null}
        </ScrollView>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 16 }}>
          {SLIDES.map((_, n) => (
            <Pressable
              key={n}
              onPress={() => setI(n)}
              accessibilityLabel={`${n + 1}`}
              style={{ width: n === i ? 26 : 10, height: 10, borderRadius: 5, backgroundColor: n === i ? t.acc : t.line }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 12, padding: 18, paddingTop: 0 }}>
          {i > 0 ? <Button kind="secondary" title={tr('common.back')} onPress={() => setI(i - 1)} style={{ flex: 1 }} /> : null}
          <Button
            title={last ? tr('intro.start') : tr('intro.next')}
            icon={last ? 'flame' : undefined}
            onPress={() => (last ? finish() : setI(i + 1))}
            style={{ flex: 2 }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
