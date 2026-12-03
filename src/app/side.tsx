import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Banner, Button, Card, Icon, Input, Screen, TopBar, Txt } from '../components/ui';
import { errorText } from '../lib/ai/errors';
import { suggestSides, type SideIdea } from '../lib/ai/sides';
import { cookContext } from '../lib/goals';
import { useLang, useT } from '../lib/i18n';
import { scaleIngredient } from '../lib/quantities';
import { QUICK_SIDES, mainNutrition, quickSide } from '../lib/sides';
import { newId, useStore } from '../lib/store';
import { useTheme, withSection } from '../lib/theme';
import type { Side } from '../lib/types';

/** Pick a side dish for a recipe: a quick one, an AI idea, or one of your recipes. */
function SidePick() {
  const t = useTheme();
  const tr = useT();
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getRecipe, recipes, updateRecipe, profile } = useStore();
  const recipe = getRecipe(id);
  const [wish, setWish] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ideas, setIdeas] = useState<SideIdea[] | null>(null);
  const [q, setQ] = useState('');
  const done = () => (router.canGoBack() ? router.back() : router.replace(`/recipe/${id}`));

  const others = useMemo(() => {
    const n = q.trim().toLowerCase();
    return recipes.filter((r) => r.id !== id && (!n || r.title.toLowerCase().includes(n) || r.tags.some((x) => x.toLowerCase().includes(n))));
  }, [recipes, id, q]);

  if (!recipe) return null;
  const sides = recipe.sides ?? [];
  const has = (name: string, recipeId?: string) => sides.some((s) => (recipeId ? s.recipeId === recipeId : s.name.toLowerCase() === name.toLowerCase()));
  const add = (side: Side) => {
    updateRecipe(recipe.id, { sides: [...sides, side] });
    done();
  };

  const ask = async () => {
    setErr(null);
    setBusy(true);
    try {
      setIdeas(await suggestSides(recipe, profile.ai, cookContext(profile), wish));
    } catch (e) {
      setErr(errorText(e, tr));
    } finally {
      setBusy(false);
    }
  };

  const Row = ({ title, sub, image, added, onPress }: { title: string; sub?: string; image?: string | null; added?: boolean; onPress: () => void }) => (
    <Pressable
      onPress={added ? undefined : onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, opacity: added ? 0.5 : pressed ? 0.6 : 1 })}
    >
      {image !== undefined ? (
        image ? (
          <Image source={{ uri: image }} style={{ width: 44, height: 44, borderRadius: 12 }} resizeMode="cover" />
        ) : (
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: t.surf, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="restaurant-outline" size={18} color={t.mute} />
          </View>
        )
      ) : null}
      <View style={{ flex: 1 }}>
        <Txt variant="label" numberOfLines={2}>
          {title}
        </Txt>
        {sub ? (
          <Txt variant="small" numberOfLines={2}>
            {sub}
          </Txt>
        ) : null}
      </View>
      <Icon name={added ? 'checkmark-circle' : 'add-circle-outline'} size={22} color={t.ink} />
    </Pressable>
  );

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr('side.pickTitle')} onBack={done} />
      <View style={{ gap: 12 }}>
        <Txt variant="small">{tr('side.pickIntro', { name: recipe.title })}</Txt>

        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="sparkles-outline" size={20} color={t.ink} />
            <Txt variant="label" style={{ flex: 1 }}>
              {tr('side.aiTitle')}
            </Txt>
          </View>
          <Input value={wish} onChangeText={setWish} placeholder={tr('side.aiWishPh')} onSubmitEditing={ask} />
          {err ? <Banner kind="error" text={err} /> : null}
          <Button kind="dark" small icon={busy ? undefined : 'sparkles'} loading={busy} disabled={busy} title={tr(ideas ? 'side.aiAgain' : 'side.aiAsk')} onPress={ask} />
          {ideas?.map((x, k) => (
            <View key={k} style={{ borderTopWidth: 1, borderTopColor: t.line }}>
              <Row
                title={x.name}
                sub={[x.why, x.nutrition ? tr('side.kcalPer', { n: Math.round(x.nutrition.kcal) }) : '', x.ingredients.map((i) => `${i.name} ${scaleIngredient(i, 1)}`.trim()).join(', ')]
                  .filter(Boolean)
                  .join(' · ')}
                added={has(x.name)}
                onPress={() => add({ id: newId(), name: x.name, how: x.how, ingredients: x.ingredients, nutrition: x.nutrition })}
              />
            </View>
          ))}
        </Card>

        <Card style={{ paddingVertical: 6 }}>
          <Txt variant="label" style={{ marginTop: 6 }}>
            {tr('side.quick')}
          </Txt>
          {QUICK_SIDES.map((qs) => {
            const s = quickSide(qs, lang, '');
            return (
              <Row
                key={qs.id}
                title={s.name}
                sub={`${s.ingredients.map((i) => `${i.name} ${scaleIngredient(i, 1)}`).join(', ')} · ${tr('side.kcalPer', { n: qs.nutrition.kcal })}`}
                added={has(s.name)}
                onPress={() => add({ ...s, id: newId() })}
              />
            );
          })}
        </Card>

        {recipes.length > 1 ? (
          <>
            <Txt variant="label">{tr('side.fromRecipes')}</Txt>
            <Input value={q} onChangeText={setQ} placeholder={tr('recipes.search')} />
            <Card style={{ paddingVertical: 6 }}>
              {others.length ? (
                others.map((r) => {
                  const n = mainNutrition(r);
                  return (
                    <Row
                      key={r.id}
                      title={r.title}
                      sub={[r.timeMinutes ? `${r.timeMinutes} ${tr('common.min')}` : '', n ? `${Math.round(n.kcal)} kcal` : ''].filter(Boolean).join(' · ')}
                      image={r.imageUrl ?? null}
                      added={has(r.title, r.id)}
                      onPress={() => add({ id: newId(), name: r.title, recipeId: r.id, ingredients: [] })}
                    />
                  );
                })
              ) : (
                <Txt variant="mute" style={{ paddingVertical: 14 }}>
                  {tr('recipes.noMatch')}
                </Txt>
              )}
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

export default withSection('recipes', SidePick);
