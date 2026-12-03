import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Banner, Button, Card, Chip, Icon, IconButton, Input, Screen, Stepper, TopBar, Txt } from '../components/ui';
import { aiPlanMeals } from '../lib/ai/plan';
import { errorText } from '../lib/ai/errors';
import { cookContext } from '../lib/goals';
import { useLang, useT, type TKey } from '../lib/i18n';
import { SLOTS, addDaysTo, dayId, mondayOf, parseDay, plansFor, weekDays } from '../lib/plan';
import { mealOf } from '../lib/sides';
import { leftovers, servingsOf } from '../lib/stash';
import { newId, useStore } from '../lib/store';
import { useTheme, withSection } from '../lib/theme';
import type { MealSlot, PlanEntry } from '../lib/types';

/** Week view: breakfast, lunch and dinner for each day. */
function PlanScreen() {
  const t = useTheme();
  const tr = useT();
  const lang = useLang();
  const locale = lang === 'cs' ? 'cs-CZ' : 'en-GB';
  const { day: startDay } = useLocalSearchParams<{ day?: string }>();
  const { plans, putPlan, removePlan, getRecipe, addToGrab, recipes, profile, stash, cooks } = useStore();
  const [wish, setWish] = useState('');
  const [aiSlots, setAiSlots] = useState<MealSlot[]>(['lunch', 'dinner']);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [monday, setMonday] = useState(() => mondayOf(startDay ? parseDay(startDay) : new Date()));
  const [note, setNote] = useState<string | null>(null);
  const days = useMemo(() => weekDays(monday), [monday]);
  const today = dayId(new Date());

  const weekLabel = `${monday.toLocaleDateString(locale, { day: 'numeric', month: 'numeric' })} – ${addDaysTo(monday, 6).toLocaleDateString(locale, { day: 'numeric', month: 'numeric' })}`;

  /** Everything still to cook this week (from today on) onto the shopping list. */
  const shopWeek = () => {
    let added = 0;
    let skipped = 0;
    let meals = 0;
    for (const p of plans) {
      if (!days.includes(p.day) || p.day < today || !p.recipeId) continue;
      const r = getRecipe(p.recipeId);
      if (!r) continue;
      const res = addToGrab(r, mealOf(r, recipes, (x) => x).ingredients, p.servings / servingsOf(r));
      added += res.added;
      skipped += res.skipped;
      meals += 1;
    }
    setNote(meals ? tr('plan.shopped', { n: added, skipped, meals }) : tr('plan.nothingToShop'));
  };

  /** Let the AI fill the empty slots for the rest of this week. */
  const fillWithAi = async () => {
    setAiError(null);
    setNote(null);
    const slots = days
      .filter((d) => d >= today)
      .flatMap((d) => aiSlots.filter((m) => !plans.some((p) => p.day === d && p.meal === m)).map((m) => ({ day: d, meal: m })));
    if (!slots.length) {
      setNote(tr('plan.aiFull'));
      return;
    }
    setAiBusy(true);
    try {
      const now = Date.now();
      const picks = await aiPlanMeals({
        recipes,
        slots,
        wish,
        context: cookContext(profile),
        stash: stash.filter((s) => s.where === 'stash').map((s) => s.name),
        leftovers: leftovers(cooks, now).map((c) => c.recipeTitle),
        recent: cooks.slice(0, 8).map((c) => c.recipeTitle),
        ai: profile.ai,
        language: lang === 'cs' ? 'Czech' : 'English',
      });
      for (const p of picks) {
        const r = getRecipe(p.recipeId);
        putPlan({ id: newId(), updatedAt: Date.now(), day: p.day, meal: p.meal, recipeId: p.recipeId, servings: r ? servingsOf(r) : 2 });
      }
      setNote(tr('plan.aiDone', { n: picks.length }));
    } catch (e) {
      setAiError(errorText(e, tr));
    } finally {
      setAiBusy(false);
    }
  };

  const Slot = ({ day, meal }: { day: string; meal: MealSlot }) => {
    const entries = plansFor(plans, day).filter((p) => p.meal === meal);
    const past = day < today;
    if (past && !entries.length) return null;
    const addBtn = past ? null : (
      <Pressable
        onPress={() => router.push({ pathname: '/plan-pick', params: { day, meal } })}
        accessibilityLabel={`${tr(`plan.${meal}` as TKey)}: ${tr('plan.add')}`}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingVertical: 6,
          paddingHorizontal: 10,
          borderRadius: t.r(12),
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: t.line,
          opacity: pressed ? 0.6 : 1,
          alignSelf: 'flex-start',
        })}
      >
        <Icon name="add" size={15} color={t.mute} />
        {entries.length ? null : <Txt variant="small">{tr('plan.add')}</Txt>}
      </Pressable>
    );
    return (
      <View style={{ flexDirection: 'row', gap: 10, alignItems: entries.length ? 'flex-start' : 'center' }}>
        <Txt variant="small" style={{ width: 66, fontFamily: t.font.semibold, paddingTop: entries.length ? 10 : 0 }}>
          {tr(`plan.${meal}` as TKey)}
        </Txt>
        <View style={{ flex: 1, gap: 6 }}>
          {entries.map((p) => (
            <PlannedRow key={p.id} p={p} onServings={(n) => putPlan({ ...p, servings: n, updatedAt: Date.now() })} onRemove={() => removePlan(p.id)} />
          ))}
          {addBtn}
        </View>
      </View>
    );
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr('plan.title')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconButton name="chevron-back" label={tr('plan.prevWeek')} onPress={() => setMonday((m) => addDaysTo(m, -7))} />
          <Pressable onPress={() => setMonday(mondayOf(new Date()))} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontFamily: t.font.display, fontSize: 22, color: t.ink }}>{weekLabel}</Text>
            {days.includes(today) ? null : <Txt variant="small">{tr('plan.backToThisWeek')}</Txt>}
          </Pressable>
          <IconButton name="chevron-forward" label={tr('plan.nextWeek')} onPress={() => setMonday((m) => addDaysTo(m, 7))} />
        </View>
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="sparkles-outline" size={20} color={t.ink} />
            <Txt variant="label" style={{ flex: 1 }}>
              {tr('plan.aiTitle')}
            </Txt>
          </View>
          <Input value={wish} onChangeText={setWish} placeholder={tr('plan.aiWishPh')} />
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            {SLOTS.map((m) => (
              <Chip
                key={m}
                small
                active={aiSlots.includes(m)}
                label={tr(`plan.${m}` as TKey)}
                onPress={() => setAiSlots((xs) => (xs.includes(m) ? xs.filter((x) => x !== m) : [...xs, m]))}
              />
            ))}
          </View>
          {aiError ? <Banner kind="error" text={aiError} /> : null}
          <Button
            icon={aiBusy ? undefined : 'sparkles'}
            loading={aiBusy}
            disabled={aiBusy || !aiSlots.length || !recipes.length}
            title={tr('plan.aiFill')}
            onPress={fillWithAi}
          />
          <Txt variant="small">{recipes.length ? tr('plan.aiHint') : tr('plan.noRecipes')}</Txt>
        </Card>
        <Button kind="secondary" icon="cart-outline" title={tr('plan.shopWeek')} onPress={shopWeek} />
        {note ? <Banner text={note} /> : null}

        {days.map((d) => {
          const date = parseDay(d);
          const isToday = d === today;
          return (
            <Card key={d} style={{ gap: 10, opacity: d < today ? 0.6 : 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: isToday ? t.acc : t.surf, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: t.font.display, fontSize: 18, color: isToday ? t.onAcc : t.ink }}>{date.getDate()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Txt variant="label" style={{ textTransform: 'capitalize' }}>
                    {date.toLocaleDateString(locale, { weekday: 'long' })}
                  </Txt>
                  {isToday ? <Txt variant="small">{tr('plan.today')}</Txt> : null}
                </View>
              </View>
              {SLOTS.map((m) => (
                <Slot key={m} day={d} meal={m} />
              ))}
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}

function PlannedRow({ p, onServings, onRemove }: { p: PlanEntry; onServings: (n: number) => void; onRemove: () => void }) {
  const t = useTheme();
  const tr = useT();
  const { getRecipe } = useStore();
  const r = p.recipeId ? getRecipe(p.recipeId) : undefined;
  const title = r?.title ?? p.title ?? '?';
  return (
    <View style={{ backgroundColor: t.surf, borderRadius: t.r(16), padding: 10, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable onPress={() => (r ? router.push(`/recipe/${r.id}`) : undefined)} style={{ flex: 1 }}>
          <Txt variant="label" numberOfLines={2}>
            {title}
          </Txt>
          {p.cookId ? <Txt variant="small">{tr('plan.leftovers')}</Txt> : r?.sides?.length ? <Txt variant="small" numberOfLines={1}>+ {r.sides.map((x) => x.name).join(', ')}</Txt> : null}
        </Pressable>
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel={tr('plan.remove')}>
          <Icon name="close-circle" size={20} color={t.mute} />
        </Pressable>
      </View>
      {r ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Stepper value={p.servings} onChange={onServings} min={1} max={20} />
          <View style={{ flex: 1 }} />
          <IconButton
            name="play"
            label={tr('plan.cook')}
            onPress={() => router.push({ pathname: '/cook/[id]', params: { id: r.id, servings: String(p.servings) } })}
            style={{ backgroundColor: t.acc, width: 40, height: 40 }}
            color={t.onAcc}
          />
        </View>
      ) : null}
    </View>
  );
}

export default withSection('recipes', PlanScreen);
