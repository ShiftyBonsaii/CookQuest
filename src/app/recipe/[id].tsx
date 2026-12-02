import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RecipeArt } from '../../components/game';
import { Banner, Button, Checkbox, Chip, IconButton, Stepper, Txt } from '../../components/ui';
import { scaleIngredient } from '../../lib/quantities';
import { useT } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { FONT, useTheme } from '../../lib/theme';

export default function RecipeScreen() {
  const t = useTheme();
  const tr = useT();
  const { id, reward } = useLocalSearchParams<{ id: string; reward?: string }>();
  const { getRecipe, deleteRecipe, cooks } = useStore();
  const recipe = getRecipe(id);
  const [servings, setServings] = useState(recipe?.servings ?? 2);
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showReward, setShowReward] = useState(!!reward);

  if (!recipe) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg, padding: 18, gap: 12 }}>
        <Txt variant="mute">{tr('recipe.gone')}</Txt>
        <Button title={tr('recipe.backToList')} onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  const factor = servings / recipe.servings;
  const n = recipe.nutrition;
  const timesCooked = cooks.filter((c) => c.recipeId === recipe.id).length;

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
          <View>
            <RecipeArt recipe={recipe} height={240} plate={150} />
            <SafeAreaView edges={['top']} style={{ position: 'absolute', left: 14, right: 14, flexDirection: 'row', justifyContent: 'space-between' }}>
              <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ backgroundColor: t.card }} />
              <IconButton name="create-outline" label="Edit recipe" onPress={() => router.push({ pathname: '/review', params: { id: recipe.id } })} style={{ backgroundColor: t.card }} />
            </SafeAreaView>
          </View>

          <View style={{ padding: 18, gap: 14 }}>
            {showReward && reward ? (
              <Banner
                text={`🎉 ${reward}`}
                action={<Button small kind="ghost" title={tr('common.nice')} onPress={() => setShowReward(false)} style={{ alignSelf: 'flex-start' }} />}
              />
            ) : null}
            <Txt variant="h1">{recipe.title}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {recipe.tags.map((tg) => (
                <Chip key={tg} label={tg} small />
              ))}
              {recipe.timeMinutes ? <Txt variant="small">· {recipe.timeMinutes} {tr('common.min')}</Txt> : null}
              {timesCooked ? <Txt variant="small">· {tr('recipe.cookedTimes', { n: timesCooked })}</Txt> : null}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
              <Txt variant="h2" style={{ flex: 1 }}>
                {tr('recipe.ingredients')}
              </Txt>
              <Stepper value={servings} onChange={setServings} />
              <Txt variant="small" style={{ marginLeft: 8 }}>
                {tr('common.servings')}
              </Txt>
            </View>
            {n ? (
              <Txt variant="small">
                {tr('recipe.perServing', { kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat })}
              </Txt>
            ) : null}

            <View>
              {recipe.ingredients.map((ing, i) => (
                <View
                  key={i}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1.5, borderBottomColor: t.line }}
                >
                  <Checkbox
                    checked={ticked.has(i)}
                    onChange={() =>
                      setTicked((s) => {
                        const c = new Set(s);
                        if (c.has(i)) c.delete(i);
                        else c.add(i);
                        return c;
                      })
                    }
                  />
                  <View style={{ flex: 1 }}>
                    <Txt style={{ fontFamily: FONT.bold, opacity: ticked.has(i) ? 0.5 : 1 }}>{ing.name}</Txt>
                    {ing.note && ing.amount != null ? <Txt variant="small">{ing.note}</Txt> : null}
                  </View>
                  <Txt variant="mute" style={{ fontFamily: FONT.semibold }}>
                    {scaleIngredient(ing, factor)}
                  </Txt>
                </View>
              ))}
            </View>

            <Button title={tr('recipe.startCooking')} icon="flame" onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings) } })} />

            <Txt variant="h2" style={{ marginTop: 10 }}>
              {tr('recipe.steps')}
            </Txt>
            {recipe.stepsGenerated ? <Txt variant="small">{tr('recipe.generated')}</Txt> : null}
            {recipe.steps.map((s, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: t.accSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt variant="label" style={{ color: t.accDark }}>
                    {i + 1}
                  </Txt>
                </View>
                <Txt style={{ flex: 1, paddingTop: 3 }}>
                  {s.text}
                  {s.minutes ? <Txt variant="small"> ({s.minutes} {tr('common.min')})</Txt> : null}
                </Txt>
              </View>
            ))}

            {recipe.sourceUrl ? (
              <Button
                kind="ghost"
                small
                icon="link-outline"
                title={tr('recipe.openOriginal')}
                onPress={() => (Platform.OS === 'web' ? window.open(recipe.sourceUrl!, '_blank') : Linking.openURL(recipe.sourceUrl!))}
                style={{ alignSelf: 'flex-start', marginTop: 8 }}
              />
            ) : null}

            <View style={{ marginTop: 20 }}>
              {confirmDelete ? (
                <View style={{ gap: 8 }}>
                  <Txt variant="label">{tr('recipe.confirmDelete', { title: recipe.title })}</Txt>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button kind="secondary" title={tr('recipe.keep')} onPress={() => setConfirmDelete(false)} style={{ flex: 1 }} small />
                    <Button
                      kind="danger"
                      title={tr('recipe.delete')}
                      onPress={() => {
                        deleteRecipe(recipe.id);
                        router.replace('/');
                      }}
                      style={{ flex: 1 }}
                      small
                    />
                  </View>
                </View>
              ) : (
                <Button kind="ghost" small icon="trash-outline" title={tr('recipe.deleteRecipe')} onPress={() => setConfirmDelete(true)} style={{ alignSelf: 'flex-start' }} />
              )}
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
