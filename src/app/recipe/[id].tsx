import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RecipeArt } from '../../components/game';
import { Banner, Button, Card, Checkbox, Chip, Icon, IconButton, Input, Segmented, Stepper, Txt } from '../../components/ui';
import { errorText } from '../../lib/ai/errors';
import { makeMyVersion, suggestSwaps } from '../../lib/ai/extract';
import { cookContext } from '../../lib/goals';
import { scaleIngredient } from '../../lib/quantities';
import { effectiveIngredients, haveStatus, stepsFor } from '../../lib/stash';
import { useT } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { useTheme, withSection } from '../../lib/theme';

function RecipeScreen() {
  const t = useTheme();
  const tr = useT();
  const { id, reward } = useLocalSearchParams<{ id: string; reward?: string }>();
  const { getRecipe, deleteRecipe, cooks, updateRecipe, stash, addToGrab, profile } = useStore();
  const recipe = getRecipe(id);
  const [servings, setServings] = useState(recipe?.servings ?? 2);
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showReward, setShowReward] = useState(!!reward);
  const [openSwap, setOpenSwap] = useState<number | null>(null);
  const [aiBusy, setAiBusy] = useState<'swaps' | 'mine' | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [writingNote, setWritingNote] = useState(false);
  const [grabMsg, setGrabMsg] = useState<string | null>(null);

  if (!recipe) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg, padding: 18, gap: 12 }}>
        <Txt variant="mute">{tr('recipe.gone')}</Txt>
        <Button title={tr('recipe.backToList')} onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  const factor = servings / recipe.servings;
  const mine = !!(recipe.myVersion && recipe.useMyVersion);
  const { list: ings, swapped } = effectiveIngredients(recipe);
  const steps = stepsFor(recipe);
  const n = mine ? recipe.myVersion!.nutrition ?? recipe.nutrition : recipe.nutrition;
  const hasSwaps = recipe.ingredients.some((i) => i.swaps?.length);
  const pickSwap = (i: number, opt: number | null) => {
    const next = { ...(recipe.activeSwaps ?? {}) };
    if (opt == null) delete next[String(i)];
    else next[String(i)] = opt;
    updateRecipe(recipe.id, { activeSwaps: next });
  };
  async function runAI(kind: 'swaps' | 'mine') {
    if (!recipe) return;
    setAiBusy(kind);
    setAiError(null);
    try {
      if (kind === 'swaps') {
        const all = await suggestSwaps(recipe, profile.ai, cookContext(profile));
        updateRecipe(recipe.id, { ingredients: recipe.ingredients.map((ing, i) => ({ ...ing, swaps: all[i] })), activeSwaps: {} });
      } else {
        const v = await makeMyVersion(recipe, note, profile.ai, cookContext(profile));
        updateRecipe(recipe.id, { myVersion: v, useMyVersion: true });
        setWritingNote(false);
        setNote('');
      }
    } catch (e) {
      setAiError(errorText(e, tr));
    } finally {
      setAiBusy(null);
    }
  }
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

            {recipe.myVersion ? (
              <Segmented
                options={[
                  { label: tr('mine.original'), value: 'orig' },
                  { label: tr('mine.mine'), value: 'mine' },
                ]}
                value={mine ? 'mine' : 'orig'}
                onChange={(v) => updateRecipe(recipe.id, { useMyVersion: v === 'mine' })}
              />
            ) : null}
            {mine ? (
              <Card style={{ gap: 6, backgroundColor: t.accSoft, borderColor: t.accSoft }}>
                <Txt variant="label" style={{ color: t.accDark }}>
                  {tr('mine.changes')}
                </Txt>
                {recipe.myVersion!.changes.map((c, i) => (
                  <Txt key={i} variant="small" style={{ color: t.ink }}>
                    • {c}
                  </Txt>
                ))}
                <Txt variant="small">{tr('mine.yourNote', { note: recipe.myVersion!.note })}</Txt>
              </Card>
            ) : null}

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
              {ings.map((ing, i) => {
                const options = mine ? undefined : recipe.ingredients[i]?.swaps;
                const isSwapped = swapped.has(i);
                const have = haveStatus(stash, ing, factor);
                return (
                  <View key={i} style={{ borderBottomWidth: 1.5, borderBottomColor: t.line }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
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
                        <Txt style={{ fontFamily: t.font.bold, opacity: ticked.has(i) ? 0.5 : 1, color: isSwapped ? t.accDark : t.ink }}>
                          {ing.name}
                        </Txt>
                        {isSwapped ? (
                          <Txt variant="small" style={{ color: t.accDark }}>
                            {tr('swap.instead', { name: recipe.ingredients[i].name })}
                          </Txt>
                        ) : ing.note && ing.amount != null ? (
                          <Txt variant="small">{ing.note}</Txt>
                        ) : null}
                        {have !== 'none' ? (
                          <Txt variant="small" style={{ color: have === 'all' ? t.good : t.gold }}>
                            {have === 'all' ? tr('recipe.inStash') : tr('recipe.someInStash')}
                          </Txt>
                        ) : null}
                      </View>
                      <Txt variant="mute" style={{ fontFamily: t.font.semibold }}>
                        {scaleIngredient(ing, factor)}
                      </Txt>
                      {options?.length ? (
                        <Pressable
                          onPress={() => setOpenSwap(openSwap === i ? null : i)}
                          hitSlop={8}
                          accessibilityLabel={tr('swap.title')}
                          style={{ padding: 6, borderRadius: 10, backgroundColor: isSwapped || openSwap === i ? t.accSoft : t.surf }}
                        >
                          <Icon name="swap-horizontal" size={18} color={isSwapped ? t.acc : t.mute} />
                        </Pressable>
                      ) : null}
                    </View>
                    {openSwap === i && options ? (
                      <View style={{ gap: 6, paddingBottom: 12, paddingLeft: 38 }}>
                        {[{ name: recipe.ingredients[i].name, amount: recipe.ingredients[i].amount, unit: recipe.ingredients[i].unit, effect: tr('swap.originalEffect') }, ...options].map(
                          (o, k) => {
                            const value = k === 0 ? null : k - 1;
                            const on = (recipe.activeSwaps?.[String(i)] ?? null) === value;
                            return (
                              <Pressable
                                key={k}
                                onPress={() => {
                                  pickSwap(i, value);
                                  setOpenSwap(null);
                                }}
                                style={{
                                  borderWidth: 1.5,
                                  borderColor: on ? t.acc : t.line,
                                  backgroundColor: on ? t.accSoft : t.card,
                                  borderRadius: 12,
                                  paddingHorizontal: 12,
                                  paddingVertical: 8,
                                }}
                              >
                                <Txt variant="label">
                                  {o.name}
                                  {o.amount != null ? <Txt variant="small"> · {scaleIngredient({ name: o.name, amount: o.amount, unit: o.unit }, factor)}</Txt> : null}
                                </Txt>
                                {o.effect ? <Txt variant="small">{o.effect}</Txt> : null}
                              </Pressable>
                            );
                          },
                        )}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            {grabMsg ? <Banner text={grabMsg} action={<Button small kind="ghost" title={tr('recipe.openStash')} onPress={() => router.push('/stash')} style={{ alignSelf: 'flex-start' }} />} /> : null}
            {aiError ? <Banner kind="error" text={aiError} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button
                kind="secondary"
                small
                icon="cart-outline"
                title={tr('recipe.addMissing')}
                onPress={() => {
                  const r = addToGrab(recipe, ings, factor);
                  setGrabMsg(
                    r.added
                      ? tr('recipe.addedToGrab', { n: r.added, skipped: r.skipped })
                      : tr('recipe.haveAll'),
                  );
                }}
              />
              {!mine && !hasSwaps ? (
                <Button kind="secondary" small icon="swap-horizontal" title={tr('swap.suggest')} loading={aiBusy === 'swaps'} disabled={!!aiBusy} onPress={() => runAI('swaps')} />
              ) : null}
              {!writingNote ? (
                <Button
                  kind="secondary"
                  small
                  icon="color-wand-outline"
                  title={recipe.myVersion ? tr('mine.redo') : tr('mine.make')}
                  disabled={!!aiBusy}
                  onPress={() => {
                    setNote(recipe.myVersion?.note ?? '');
                    setWritingNote(true);
                  }}
                />
              ) : null}
            </View>
            {writingNote ? (
              <Card style={{ gap: 10 }}>
                <Txt variant="label">{tr('mine.ask')}</Txt>
                <Input value={note} onChangeText={setNote} placeholder={tr('mine.placeholder')} multiline />
                <Txt variant="small">{tr('mine.keepsOriginal')}</Txt>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button kind="ghost" small title={tr('common.cancel')} onPress={() => setWritingNote(false)} style={{ flex: 1 }} />
                  <Button small title={tr('mine.go')} icon="sparkles" loading={aiBusy === 'mine'} disabled={!note.trim() || !!aiBusy} onPress={() => runAI('mine')} style={{ flex: 2 }} />
                </View>
                {recipe.myVersion ? (
                  <Button
                    kind="ghost"
                    small
                    icon="trash-outline"
                    title={tr('mine.remove')}
                    onPress={() => {
                      updateRecipe(recipe.id, { myVersion: null, useMyVersion: false });
                      setWritingNote(false);
                    }}
                    style={{ alignSelf: 'flex-start' }}
                  />
                ) : null}
              </Card>
            ) : null}

            <Button title={tr('recipe.startCooking')} icon="flame" onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings) } })} />

            <Txt variant="h2" style={{ marginTop: 10 }}>
              {tr('recipe.steps')}
            </Txt>
            {!mine && recipe.stepsGenerated ? <Txt variant="small">{tr('recipe.generated')}</Txt> : null}
            {steps.map((s, i) => (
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

export default withSection('recipes', RecipeScreen);
