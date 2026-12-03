import { roastText } from '../../lib/roast';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { PhotoPanel } from '../../components/game';
import { Button, Card, Chip, Icon, ProgressBar, Screen, Segmented, Txt } from '../../components/ui';
import {
  addDays,
  dailyTargets,
  dayStart,
  mealsBetween,
  sumNutrition,
  targetsForDay,
  trains,
  workoutsBetween,
  type Meal,
  type Targets,
} from '../../lib/goals';
import { useLang, useT, type Lang, type T } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { useTheme, withSection } from '../../lib/theme';

type Period = 'today' | 'week' | 'month';

function startOfWeekMon(ts: number): number {
  const d = new Date(dayStart(ts));
  const dow = (d.getDay() + 6) % 7;
  return addDays(d.getTime(), -dow);
}

function MacroTiles({ got, goal, tr }: { got: Targets; goal: Targets; tr: T }) {
  const t = useTheme();
  const tiles: [string, number, number, string, string][] = [
    [tr('stats.protein'), got.protein, goal.protein, t.acc, t.onAcc],
    [tr('stats.carbs'), got.carbs, goal.carbs, t.acc2, t.onAcc2],
    [tr('stats.fat'), got.fat, goal.fat, t.card, t.ink],
  ];
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {tiles.map(([name, v, g, bg, fg]) => (
          <View key={name} style={{ flex: 1, backgroundColor: bg, borderRadius: t.r(22), padding: 14 }}>
            <Text style={{ fontFamily: t.font.regular, fontSize: 12, color: fg, opacity: 0.8 }}>{name}</Text>
            <Text style={{ fontFamily: t.font.display, fontSize: 30, color: fg }}>
              {Math.round(v)}
              <Text style={{ fontFamily: t.font.regular, fontSize: 13 }}> g</Text>
            </Text>
            <Text style={{ fontFamily: t.font.regular, fontSize: 11, color: fg, opacity: 0.75 }}>{tr('stats.ofGoal', { n: g })}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.card, borderRadius: t.r(18), paddingHorizontal: 14, paddingVertical: 10 }}>
        <Txt variant="small" style={{ width: 70, color: t.ink }}>
          {tr('stats.fibre')}
        </Txt>
        <View style={{ flex: 1 }}>
          <ProgressBar value={goal.fibre ? Math.min(1, got.fibre / goal.fibre) : 0} height={8} />
        </View>
        <Txt variant="small">
          {Math.round(got.fibre)} / {goal.fibre} g
        </Txt>
      </View>
    </View>
  );
}

const PORTION_CHOICES = [0.5, 1, 1.5, 2];

/** One meal in the list. Hold it for options: change the portion, put it back, remove it. */
function MealRow({ m, tr, lang }: { m: Meal; tr: T; lang: Lang }) {
  const t = useTheme();
  const { cooks, updateCook, removeCook, removeLog } = useStore();
  const [open, setOpen] = useState(false);
  const [sureDelete, setSureDelete] = useState(false);
  const time = new Date(m.at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
  const where =
    m.kind === 'out' ? tr(`place.${m.place ?? 'restaurant'}`) : m.kind === 'leftover' ? tr('stats.leftovers') : tr('stats.home');
  const portions = m.portions ? `${m.portions} × ${tr('common.portion')} · ` : '';
  const [cookId, eatIdx] = m.kind === 'leftover' ? [m.id.split(':')[0], Number(m.id.split(':')[1])] : [m.id, -1];
  const cook = m.kind === 'out' ? undefined : cooks.find((c) => c.id === cookId);
  const close = () => {
    setOpen(false);
    setSureDelete(false);
  };

  /** Change how much you ate (leftovers adjust). 0 = didn't eat it: it goes back to Stash. */
  const setPortions = (n: number) => {
    if (!cook) return;
    if (m.kind === 'home') updateCook(cook.id, { portionsEaten: n, servingsMade: Math.max(cook.servingsMade, n) });
    else {
      const eats = (cook.eats ?? []).map((e, i) => (i === eatIdx ? { ...e, portions: n } : e)).filter((e) => e.portions > 0);
      updateCook(cook.id, { eats });
    }
    close();
  };
  /** Gone from your history, but still eaten (it doesn't come back to Stash). */
  const hide = () => {
    if (m.kind === 'out' && m.logId) removeLog(m.logId);
    else if (cook && m.kind === 'home') updateCook(cook.id, { hideMeal: true });
    else if (cook) updateCook(cook.id, { eats: (cook.eats ?? []).map((e, i) => (i === eatIdx ? { ...e, hidden: true } : e)) });
    close();
  };

  const option = (icon: React.ComponentProps<typeof Icon>['name'], label: string, onPress: () => void, danger?: boolean) => (
    <Pressable
      key={label}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name={icon} size={18} color={danger ? (t.dark ? '#ff8a8a' : '#c02626') : t.ink} />
      <Txt style={{ flex: 1, color: danger ? (t.dark ? '#ff8a8a' : '#c02626') : t.ink }}>{label}</Txt>
    </Pressable>
  );

  return (
    <Pressable
      onLongPress={() => (open ? close() : setOpen(true))}
      onPress={() => (open ? close() : m.logId ? router.push({ pathname: '/eat-out', params: { id: m.logId } }) : undefined)}
      delayLongPress={350}
      style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: t.line, gap: 2 }}
    >
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Txt variant="label" style={{ flex: 1 }} numberOfLines={2}>
          {m.title}
        </Txt>
        <Txt variant="small" style={{ fontFamily: t.font.bold }}>
          {m.nutrition ? `${m.nutrition.kcal} kcal` : '?'}
        </Txt>
      </View>
      <Txt variant="small">
        {time} · {portions}
        {where}
        {m.nutrition?.protein ? ` · ${tr('stats.gProtein', { n: m.nutrition.protein })}` : ''}
      </Txt>
      {m.kind === 'out' && roastText(m, lang) ? <Txt style={{ fontStyle: 'italic', color: t.mute, marginTop: 2 }}>“{roastText(m, lang)}”</Txt> : null}
      {open ? (
        <View style={{ backgroundColor: t.card, borderRadius: t.r(16), paddingHorizontal: 14, paddingVertical: 4, marginTop: 8 }}>
          {cook ? (
            <View style={{ paddingVertical: 10, gap: 8 }}>
              <Txt variant="small">{tr('meal.howMuch')}</Txt>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {PORTION_CHOICES.map((n) => (
                  <Chip key={n} small active={m.portions === n} label={`${n === 0.5 ? '½' : n === 1.5 ? '1½' : n} × ${tr('common.portion')}`} onPress={() => setPortions(n)} />
                ))}
              </View>
            </View>
          ) : null}
          {cook ? option('arrow-undo-outline', tr('meal.putBack'), () => setPortions(0)) : null}
          {m.logId ? option('create-outline', tr('meal.edit'), () => router.push({ pathname: '/eat-out', params: { id: m.logId } })) : null}
          {option('eye-off-outline', tr(m.kind === 'out' ? 'meal.removeOut' : 'meal.hide'), hide)}
          {cook && m.kind === 'home'
            ? sureDelete
              ? option('trash-outline', tr('meal.deleteSure'), () => {
                  removeCook(cook.id);
                  close();
                }, true)
              : option('trash-outline', tr('meal.deleteCook'), () => setSureDelete(true), true)
            : null}
          {option('close', tr('common.cancel'), close)}
        </View>
      ) : null}
    </Pressable>
  );
}

function StatsScreen() {
  const t = useTheme();
  const tr = useT();
  const lang = useLang();
  const { cooks, logs, recipes, profile } = useStore();
  const [period, setPeriod] = useState<Period>('today');
  const now = Date.now();
  const today = dayStart(now);

  const data = useMemo(() => {
    const from = period === 'today' ? today : period === 'week' ? startOfWeekMon(now) : new Date(new Date(today).setDate(1)).getTime();
    const to = addDays(today, 1);
    const meals = mealsBetween(from, to, cooks, logs, recipes);
    const workouts = workoutsBetween(from, to, logs);
    // Per-day totals and targets.
    const days: { start: number; home: number; out: number; target: Targets }[] = [];
    for (let d = from; d < to; d = addDays(d, 1)) {
      const e = addDays(d, 1);
      const dm = meals.filter((m) => m.at >= d && m.at < e);
      days.push({
        start: d,
        home: sumNutrition(dm.filter((m) => m.kind !== 'out')).kcal,
        out: sumNutrition(dm.filter((m) => m.kind === 'out')).kcal,
        target: targetsForDay(profile, workoutsBetween(d, e, logs)),
      });
    }
    return { from, meals, workouts, days, total: sumNutrition(meals) };
  }, [period, today, now, cooks, logs, recipes, profile]);

  const nDays = data.days.length || 1;
  // Averages only count days you logged something, so empty days don't drag them down.
  const loggedDays = data.days.filter((d) => d.home + d.out > 0).length || 1;
  const avg = (k: keyof Targets) => Math.round(data.days.reduce((s, d) => s + d.target[k], 0) / nDays);
  const goal: Targets = { kcal: avg('kcal'), protein: avg('protein'), carbs: avg('carbs'), fat: avg('fat'), fibre: avg('fibre') };
  const got: Targets =
    period === 'today'
      ? data.total
      : {
          kcal: Math.round(data.total.kcal / loggedDays),
          protein: Math.round(data.total.protein / loggedDays),
          carbs: Math.round(data.total.carbs / loggedDays),
          fat: Math.round(data.total.fat / loggedDays),
          fibre: Math.round(data.total.fibre / loggedDays),
        };
  const left = goal.kcal - got.kcal;
  const outs = data.meals.filter((m) => m.kind === 'out');
  const homeCount = data.meals.filter((m) => m.kind !== 'out').length;
  const base = dailyTargets(profile);
  const hour = new Date(now).getHours();

  // Bars: days for week, weeks (daily average) for month.
  const bars =
    period === 'week'
      ? Array.from({ length: 7 }, (_, i) => {
          const start = addDays(data.from, i);
          const d = data.days.find((x) => x.start === start);
          return { label: new Date(start).toLocaleDateString(lang, { weekday: 'narrow' }), home: d?.home ?? 0, out: d?.out ?? 0 };
        })
      : period === 'month'
        ? Array.from({ length: Math.ceil(data.days.length / 7) }, (_, i) => {
            const chunk = data.days.slice(i * 7, i * 7 + 7);
            const n = chunk.filter((d) => d.home + d.out > 0).length || 1;
            return {
              label: `${new Date(chunk[0].start).getDate()}.`,
              home: Math.round(chunk.reduce((s, d) => s + d.home, 0) / n),
              out: Math.round(chunk.reduce((s, d) => s + d.out, 0) / n),
            };
          })
        : [];
  const maxBar = Math.max(goal.kcal, ...bars.map((b) => b.home + b.out), 1);

  // This month's recap card: count of home cooks, photo of the most cooked recipe.
  const recap = useMemo(() => {
    const d = new Date(today);
    const from = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const mine = cooks.filter((c) => !c.deleted && c.cookedAt >= from);
    const counts = new Map<string, number>();
    mine.forEach((c) => counts.set(c.recipeId, (counts.get(c.recipeId) ?? 0) + 1));
    const ranked = [...recipes].filter((r) => counts.has(r.id)).sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
    const photo = ranked.find((r) => r.imageUrl) ?? ranked[0] ?? recipes.find((r) => r.imageUrl) ?? { id: 'recap', emoji: '🍽️', imageUrl: null };
    return { home: mine.length, photo, month: d.toLocaleDateString(lang, { month: 'long' }) };
  }, [cooks, recipes, today, lang]);

  return (
    <Screen scroll style={{ paddingBottom: 40 }}>
      <Txt variant="h1" style={{ marginBottom: 12 }}>
        {tr(t.title('stats'))}
      </Txt>
      <Segmented
        options={[
          { label: tr('stats.today'), value: 'today' as Period },
          { label: tr('stats.week'), value: 'week' as Period },
          { label: tr('stats.month'), value: 'month' as Period },
        ]}
        value={period}
        onChange={setPeriod}
      />

      <View style={{ marginTop: 14, gap: 8, backgroundColor: t.night, borderRadius: t.r(28), padding: 20 }}>
        <Text style={{ fontFamily: t.font.regular, fontSize: 13, color: t.nightMute }}>{tr('stats.energy')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          <Text style={{ fontFamily: t.font.display, fontSize: 60, lineHeight: 66, color: t.onNight }}>{got.kcal.toLocaleString(lang)}</Text>
          <Text style={{ fontFamily: t.font.regular, fontSize: 14, color: t.nightMute }}>
            {period === 'today' ? tr('stats.kcalOf', { goal: goal.kcal.toLocaleString(lang) }) : tr('stats.kcalAvg', { goal: goal.kcal.toLocaleString(lang) })}
          </Text>
        </View>
        {period === 'today' ? (
          <View style={{ gap: 8 }}>
            <View style={{ height: 14, borderRadius: 7, backgroundColor: '#3a3a3a', overflow: 'hidden' }}>
              <View style={{ width: `${goal.kcal ? Math.min(1, got.kcal / goal.kcal) * 100 : 0}%`, height: '100%', borderRadius: 7, backgroundColor: t.acc }} />
            </View>
            <Text style={{ fontFamily: t.font.semibold, fontSize: 14, color: t.onNight }}>
              {left >= 0 ? tr('stats.left', { n: left.toLocaleString(lang) }) : tr('stats.over', { n: (-left).toLocaleString(lang) })}
            </Text>
          </View>
        ) : null}
        {period === 'today' && hour >= 12 && got.protein < goal.protein * 0.5 ? (
          <Text style={{ fontFamily: t.font.regular, fontSize: 13, color: t.nightMute }}>{tr('stats.proteinBehind', { n: goal.protein - got.protein })}</Text>
        ) : null}
        {!base.personal ? (
          <Pressable onPress={() => router.push('/goal')}>
            <Text style={{ fontFamily: t.font.regular, fontSize: 13, color: t.acc, textDecorationLine: 'underline' }}>{tr('stats.setGoal')}</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={{ marginTop: 10 }}>
        <MacroTiles got={got} goal={goal} tr={tr} />
      </View>

      {period === 'today' ? (
        data.workouts.length ? (
          <Card style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }} onPress={() => router.push('/workout')}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.acc, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="flame" size={20} color={t.onAcc} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="label">
                {tr('stats.trainingDay')} ·{' '}
                {data.workouts.map((w) => `${tr(`sport.${w.sport ?? 'other'}` as 'sport.other')}, ${w.minutes} ${tr('common.min')}`).join(' + ')}
              </Txt>
              <Txt variant="small">
                {tr('stats.burned', { kcal: data.workouts.reduce((s, w) => s + (w.kcalBurned ?? 0), 0), goal: goal.kcal.toLocaleString(lang) })}
              </Txt>
            </View>
          </Card>
        ) : (
          <Button
            kind="secondary"
            icon="barbell-outline"
            title={trains(profile.goal) ? tr('stats.logWorkout') : tr('stats.logWorkoutAny')}
            onPress={() => router.push('/workout')}
            style={{ marginTop: 8 }}
          />
        )
      ) : (
        <Card style={{ marginTop: 10, gap: 8 }}>
          <Txt variant="label">{period === 'week' ? tr('stats.byDay') : tr('stats.byWeek')}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8 }}>
            {bars.map((b, i) => (
              <View key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                {b.out ? <View style={{ height: `${(b.out / maxBar) * 100}%`, backgroundColor: t.acc2, borderTopLeftRadius: 10, borderTopRightRadius: 10 }} /> : null}
                <View
                  style={{
                    height: `${(b.home / maxBar) * 100}%`,
                    backgroundColor: t.night,
                    borderTopLeftRadius: b.out ? 0 : 10,
                    borderTopRightRadius: b.out ? 0 : 10,
                    borderBottomLeftRadius: 10,
                    borderBottomRightRadius: 10,
                    minHeight: b.home || b.out ? 6 : 6,
                    opacity: b.home || b.out ? 1 : 0.12,
                  }}
                />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {bars.map((b, i) => (
              <Txt key={i} variant="small" style={{ flex: 1, textAlign: 'center', fontSize: 11 }}>
                {b.label}
              </Txt>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.night }} />
              <Txt variant="small">{tr('stats.home')}</Txt>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: t.acc2 }} />
              <Txt variant="small">{tr('stats.out')}</Txt>
            </View>
          </View>
          <Txt variant="small">
            {tr('stats.counts', { home: homeCount, out: outs.length, workouts: data.workouts.length })}
          </Txt>
        </Card>
      )}

      {period === 'today' ? (
        <View style={{ marginTop: 18 }}>
          <Txt variant="h2">{tr('stats.meals')}</Txt>
          {data.meals.length ? <Txt variant="small">{tr('meal.holdHint')}</Txt> : null}
          {data.meals.length ? (
            data.meals.map((m) => <MealRow key={m.id} m={m} tr={tr} lang={lang} />)
          ) : (
            <Txt variant="mute" style={{ marginTop: 6 }}>
              {tr('stats.noMeals')}
            </Txt>
          )}
        </View>
      ) : (
        <View style={{ marginTop: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <Txt variant="h2" style={{ flex: 1 }}>
              {tr('stats.eatingOut')}
            </Txt>
            <Txt variant="small">{tr('stats.outCount', { n: outs.length })}</Txt>
          </View>
          {outs.length ? (
            [...outs].reverse().map((m) => <MealRow key={m.id} m={m} tr={tr} lang={lang} />)
          ) : (
            <Txt variant="mute" style={{ marginTop: 6 }}>
              {tr('stats.noOut')}
            </Txt>
          )}
        </View>
      )}
      <Button icon="restaurant-outline" title={tr('stats.logOut')} onPress={() => router.push('/eat-out')} style={{ marginTop: 14 }} />

      <Txt variant="h2" style={{ marginTop: 24, marginBottom: 8 }}>
        {tr('stats.recaps')}
      </Txt>
      <Pressable
        onPress={() => router.push({ pathname: '/recap', params: { period: 'month', offset: '0' } })}
        accessibilityLabel={tr('stats.recapThisMonth')}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
      >
        <PhotoPanel recipe={recap.photo} height={190} radius={28}>
          <View style={{ padding: 18, flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: t.font.regular, fontSize: 12, color: '#e6e6e6' }}>{tr('stats.recapCard', { month: recap.month })}</Text>
              <Text style={{ fontFamily: t.font.display, fontSize: 32, lineHeight: 36, color: '#ffffff', textTransform: 'uppercase' }}>
                {tr('stats.recapMeals', { n: recap.home })}
              </Text>
            </View>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.acc, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="arrow-forward" size={20} color={t.onAcc} />
            </View>
          </View>
        </PhotoPanel>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <Button small kind="secondary" title={tr('stats.recapLastMonth')} onPress={() => router.push({ pathname: '/recap', params: { period: 'month', offset: '-1' } })} style={{ flex: 1 }} />
        <Button small kind="secondary" title={tr('stats.recapYear')} onPress={() => router.push({ pathname: '/recap', params: { period: 'year', offset: '0' } })} style={{ flex: 1 }} />
      </View>
    </Screen>
  );
}

export default withSection('stats', StatsScreen);
