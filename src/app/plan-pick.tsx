import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Banner, Button, Card, Icon, Input, Screen, TopBar, Txt } from '../components/ui';
import { aiPlanMeals } from '../lib/ai/plan';
import { errorText } from '../lib/ai/errors';
import { cookContext } from '../lib/goals';
import { useLang, useT, type TKey } from '../lib/i18n';
import { parseDay } from '../lib/plan';
import { leftovers, portionsLeft, servingsOf } from '../lib/stash';
import { newId, useStore } from '../lib/store';
import { useTheme, withSection } from '../lib/theme';
import type { MealSlot } from '../lib/types';

/** Pick what to eat for one meal slot: leftovers first, then your recipes. */
function PlanPick() {
  const t = useTheme();
  const tr = useT();
  const { day, meal } = useLocalSearchParams<{ day: string; meal: MealSlot }>();
  const { recipes, cooks, putPlan, profile, stash } = useStore();
  const lang = useLang();
  const [q, setQ] = useState('');
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const left = useMemo(() => leftovers(cooks, Date.now()), [cooks]);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? recipes.filter((r) => r.title.toLowerCase().includes(n) || r.tags.some((x) => x.toLowerCase().includes(n))) : recipes;
  }, [recipes, q]);

  const done = () => (router.canGoBack() ? router.back() : router.replace('/plan'));
  const pickRecipe = (id: string, servings: number) => {
    putPlan({ id: newId(), updatedAt: Date.now(), day, meal, recipeId: id, servings });
    done();
  };

  const askAi = async () => {
    setErr(null);
    setBusy(true);
    try {
      const [pick] = await aiPlanMeals({
        recipes,
        slots: [{ day, meal }],
        wish,
        context: cookContext(profile),
        stash: stash.filter((s) => s.where === 'stash').map((s) => s.name),
        leftovers: left.map((c) => c.recipeTitle),
        recent: cooks.slice(0, 8).map((c) => c.recipeTitle),
        ai: profile.ai,
        language: lang === 'cs' ? 'Czech' : 'English',
      });
      const r = recipes.find((x) => x.id === pick.recipeId);
      pickRecipe(pick.recipeId, r ? servingsOf(r) : 2);
    } catch (e) {
      setErr(errorText(e, tr));
    } finally {
      setBusy(false);
    }
  };

  const dateLabel = day ? parseDay(day).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'numeric' }) : '';

  const Row = ({ title, sub, image, onPress }: { title: string; sub?: string; image?: string | null; onPress: () => void }) => (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
      {image ? (
        <Image source={{ uri: image }} style={{ width: 48, height: 48, borderRadius: 14 }} resizeMode="cover" />
      ) : (
        <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: t.surf, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="restaurant-outline" size={20} color={t.mute} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Txt variant="label" numberOfLines={2}>
          {title}
        </Txt>
        {sub ? <Txt variant="small">{sub}</Txt> : null}
      </View>
      <Icon name="add-circle-outline" size={22} color={t.ink} />
    </Pressable>
  );

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr(`plan.${meal}` as TKey)} onBack={done} />
      <View style={{ gap: 12 }}>
        <Txt variant="small" style={{ textTransform: 'capitalize' }}>
          {dateLabel}
        </Txt>
        {recipes.length ? (
          <Card style={{ gap: 10 }}>
            <Txt variant="label">{tr('plan.aiOneTitle')}</Txt>
            <Input value={wish} onChangeText={setWish} placeholder={tr('plan.aiWishPh')} onSubmitEditing={askAi} />
            {err ? <Banner kind="error" text={err} /> : null}
            <Button kind="dark" small icon={busy ? undefined : 'sparkles'} loading={busy} disabled={busy} title={tr('plan.aiPick')} onPress={askAi} />
          </Card>
        ) : null}
        {left.length ? (
          <Card style={{ paddingVertical: 6 }}>
            <Txt variant="label" style={{ marginTop: 6 }}>
              {tr('plan.fromLeftovers')}
            </Txt>
            {left.map((c) => (
              <Row
                key={c.id}
                title={c.recipeTitle}
                sub={tr('plan.portionsLeft', { n: portionsLeft(c) })}
                image={c.imageUrl}
                onPress={() => {
                  putPlan({ id: newId(), updatedAt: Date.now(), day, meal, recipeId: c.recipeId, cookId: c.id, title: c.recipeTitle, servings: 1 });
                  done();
                }}
              />
            ))}
          </Card>
        ) : null}
        <Input value={q} onChangeText={setQ} placeholder={tr('recipes.search')} />
        <Card style={{ paddingVertical: 6 }}>
          {shown.length ? (
            shown.map((r) => (
              <Row
                key={r.id}
                title={r.title}
                sub={[r.timeMinutes ? `${r.timeMinutes} ${tr('common.min')}` : '', tr('plan.forServings', { n: servingsOf(r) })].filter(Boolean).join(' · ')}
                image={r.imageUrl}
                onPress={() => pickRecipe(r.id, servingsOf(r))}
              />
            ))
          ) : (
            <Txt variant="mute" style={{ paddingVertical: 14 }}>
              {recipes.length ? tr('recipes.noMatch') : tr('plan.noRecipes')}
            </Txt>
          )}
        </Card>
      </View>
    </Screen>
  );
}

export default withSection('recipes', PlanPick);
