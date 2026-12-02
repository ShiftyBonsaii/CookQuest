import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../components/ui';
import { addDays, dayStart, mealsBetween, sumNutrition, targetsForDay, workoutsBetween } from '../lib/goals';
import { useLang, useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { textOn, useTheme, withSection } from '../lib/theme';

interface Slide {
  kicker: string;
  big?: string;
  text: string;
  foot: string;
  colour: string;
}

/** Wrapped-style recap of a month or a year, one swipeable card at a time. */
function RecapScreen() {
  const t = useTheme();
  const tr = useT();
  const lang = useLang();
  const { width } = useWindowDimensions();
  const { period = 'month', offset = '0' } = useLocalSearchParams<{ period?: 'month' | 'year'; offset?: string }>();
  const { cooks, logs, recipes, profile } = useStore();
  const [page, setPage] = useState(0);
  const [pageH, setPageH] = useState(0);
  const comic = profile.shop.recapStyle === 'comic' && profile.shop.owned.includes('recap.comic');

  const { slides, label } = useMemo(() => {
    const now = new Date();
    const off = Number(offset) || 0;
    const start = period === 'year' ? new Date(now.getFullYear() + off, 0, 1) : new Date(now.getFullYear(), now.getMonth() + off, 1);
    const end = period === 'year' ? new Date(start.getFullYear() + 1, 0, 1) : new Date(start.getFullYear(), start.getMonth() + 1, 1);
    const from = start.getTime();
    const to = Math.min(end.getTime(), addDays(dayStart(Date.now()), 1));
    const label =
      period === 'year' ? String(start.getFullYear()) : start.toLocaleDateString(lang, { month: 'long', ...(off < 0 && start.getMonth() === 11 ? { year: 'numeric' } : {}) });

    const meals = mealsBetween(from, to, cooks, logs, recipes);
    const home = cooks.filter((c) => !c.deleted && c.cookedAt >= from && c.cookedAt < to);
    const outs = logs.filter((l) => !l.deleted && l.type === 'out' && l.at >= from && l.at < to);
    const workouts = workoutsBetween(from, to, logs);

    // Average day (only days with something logged).
    let days = 0;
    let proteinDays = 0;
    for (let d = from; d < to; d = addDays(d, 1)) {
      const e = addDays(d, 1);
      const dm = meals.filter((m) => m.at >= d && m.at < e);
      if (!dm.length) continue;
      days++;
      const goal = targetsForDay(profile, workoutsBetween(d, e, logs));
      if (sumNutrition(dm).protein >= goal.protein * 0.9) proteinDays++;
    }
    const total = sumNutrition(meals);
    const avgKcal = days ? Math.round(total.kcal / days) : 0;
    const avgProtein = days ? Math.round(total.protein / days) : 0;

    // Top recipes.
    const counts = new Map<string, { title: string; n: number }>();
    home.forEach((c) => counts.set(c.recipeId, { title: c.recipeTitle, n: (counts.get(c.recipeId)?.n ?? 0) + 1 }));
    const top = [...counts.values()].sort((a, b) => b.n - a.n);

    // Eating out: most common weekday.
    const dayCounts = new Map<number, number>();
    outs.forEach((o) => dayCounts.set(new Date(o.at).getDay(), (dayCounts.get(new Date(o.at).getDay()) ?? 0) + 1));
    const topDay = [...dayCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const fast = outs.filter((o) => o.place === 'fastfood').length;

    // Style: most common tag among home cooks.
    const tagCounts = new Map<string, number>();
    home.forEach((c) => recipes.find((r) => r.id === c.recipeId)?.tags.forEach((tg) => tagCounts.set(tg, (tagCounts.get(tg) ?? 0) + 1)));
    const topTag = [...tagCounts.entries()].sort((a, b) => b[1] - a[1])[0];

    const palette = comic ? ['#ffd23f', '#3bceac', '#ee4266', '#540d6e', '#0ead69', '#ff8c42'] : [t.acc, '#c9bff7', '#1c1c1c', '#2b2724', '#3d3570', '#ffbe98'];
    const out: Slide[] = [
      {
        kicker: period === 'year' ? tr('recap.yearIn', { label }) : tr('recap.monthIn', { label }),
        big: String(home.length),
        text: tr('recap.cookedHome'),
        foot: outs.length ? tr('recap.plusOut', { n: outs.length }) : tr('recap.swipe'),
        colour: palette[0],
      },
      {
        kicker: tr('recap.avgDay'),
        big: avgKcal.toLocaleString(lang),
        text: tr('recap.avgText', { protein: avgProtein }),
        foot: days ? tr('recap.proteinDays', { n: proteinDays, days }) : tr('recap.noData'),
        colour: palette[1],
      },
      top[0]
        ? {
            kicker: tr('recap.topRecipe'),
            text: top[0].title,
            big: undefined,
            foot: [tr('recap.cookedTimes', { n: top[0].n }), top[1] ? tr('recap.runnerUp', { title: top[1].title, n: top[1].n }) : ''].filter(Boolean).join(' '),
            colour: palette[2],
          }
        : { kicker: tr('recap.topRecipe'), text: tr('recap.noTop'), foot: tr('recap.nextTime'), colour: palette[2] },
      {
        kicker: tr('recap.eatingOut'),
        big: String(outs.length),
        text: outs.length ? tr('recap.outText', { fast }) : tr('recap.outNone'),
        foot: topDay ? tr('recap.outDay', { day: new Date(2026, 10, 1 + ((topDay[0] + 7 - 0) % 7)).toLocaleDateString(lang, { weekday: 'long' }) }) : tr('recap.outJudge'),
        colour: palette[3],
      },
    ];
    if (workouts.length) {
      out.push({
        kicker: tr('recap.workouts'),
        big: String(workouts.length),
        text: tr('recap.workoutText', { min: workouts.reduce((s, w) => s + (w.minutes ?? 0), 0) }),
        foot: tr('recap.workoutKcal', { kcal: workouts.reduce((s, w) => s + (w.kcalBurned ?? 0), 0).toLocaleString(lang) }),
        colour: palette[5],
      });
    }
    out.push({
      kicker: tr('recap.style', { label }),
      text: topTag ? tr('recap.styleName', { tag: topTag[0].toLowerCase() }) : tr('recap.styleFresh'),
      foot: topTag && home.length ? tr('recap.styleShare', { pct: Math.round((topTag[1] / home.length) * 100), tag: topTag[0].toLowerCase() }) : tr('recap.share'),
      colour: palette[4],
    });
    return { slides: out, label };
  }, [period, offset, cooks, logs, recipes, profile, lang, tr, comic, t.acc]);

  const share = () => {
    const text = slides.map((s) => `${s.kicker}: ${[s.big, s.text].filter(Boolean).join(' ')}. ${s.foot}`).join('\n');
    Share.share({ message: `${tr('recap.shareTitle', { label })}\n\n${text}` }).catch(() => {});
  };

  const fontBig = comic ? 'Righteous_400Regular' : t.font.display;
  const fontText = comic ? 'Righteous_400Regular' : t.font.semibold;
  const inkFor = (c: string) => (comic ? '#111' : textOn(c));
  const top = inkFor(slides[page]?.colour ?? t.acc);

  return (
    <View style={{ flex: 1, backgroundColor: slides[page]?.colour ?? t.acc }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', gap: 4, paddingHorizontal: 16, paddingTop: 8 }}>
          {slides.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: top, opacity: i <= page ? 1 : 0.3 }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 8 }}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/stats'))} hitSlop={10} accessibilityLabel={tr('common.back')} style={{ padding: 6 }}>
            <Icon name="close" size={26} color={top} />
          </Pressable>
          <Pressable onPress={share} hitSlop={10} accessibilityLabel={tr('recap.shareBtn')} style={{ padding: 6 }}>
            <Icon name="share-outline" size={24} color={top} />
          </Pressable>
        </View>
        <ScrollView
          style={{ flex: 1 }}
          onLayout={(e) => setPageH(e.nativeEvent.layout.height)}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          scrollEventThrottle={64}
        >
          {slides.map((s, i) => (
            <View key={i} style={{ width, height: pageH || undefined, padding: 28, justifyContent: 'space-between', paddingBottom: 60 }}>
              <Text style={{ color: inkFor(s.colour), fontFamily: fontText, fontSize: 20, opacity: 0.9, marginTop: 20 }}>{s.kicker}</Text>
              <View
                style={
                  comic
                    ? { backgroundColor: '#fff', borderWidth: 4, borderColor: '#111', borderRadius: 6, padding: 18, transform: [{ rotate: i % 2 ? '1.5deg' : '-1.5deg' }] }
                    : undefined
                }
              >
                {s.big ? <Text style={{ color: inkFor(s.colour), fontFamily: fontBig, fontSize: 84, lineHeight: 92 }}>{s.big}</Text> : null}
                <Text style={{ color: inkFor(s.colour), fontFamily: fontText, fontSize: s.big ? 24 : 34, lineHeight: s.big ? 30 : 40 }}>{s.text}</Text>
                {comic ? <Text style={{ position: 'absolute', right: -10, top: -22, fontSize: 34 }}>💥</Text> : null}
              </View>
              <Text style={{ color: inkFor(s.colour), fontFamily: comic ? 'Righteous_400Regular' : t.font.semibold, fontSize: 18, lineHeight: 25 }}>{s.foot}</Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

export default withSection('stats', RecapScreen);
