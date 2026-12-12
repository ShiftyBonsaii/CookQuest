import { router, useLocalSearchParams } from 'expo-router';
import React, { useState, useEffect } from 'react';
import * as Clipboard from 'expo-clipboard';
import { Linking, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { shareLink } from '../../lib/share';
import { ShareSetupError } from '../../lib/sync';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { FoodPhotoMenu, PhotoPanel } from '../../components/game';
import { Banner, Button, Card, Checkbox, Chip, Icon, IconButton, Input, Segmented, Stepper, Txt } from '../../components/ui';
import { errorText } from '../../lib/ai/errors';
import { makeMyVersion, suggestSwaps } from '../../lib/ai/extract';
import { ingredientNutrition } from '../../lib/ai/ingredient';
import { cookContext } from '../../lib/goals';
import { formatAmount, parseAmount, scaleIngredient } from '../../lib/quantities';
import { foodName, initFoods, showFoodName, standInsFor } from '../../lib/foods';
import { mealOf, sideName, scaleForAmount, sideNutrition, sidePerServing, stepSide } from '../../lib/sides';
import { effectiveIngredients, findInStash, haveStatus, isSpice, keepsDaysFor, withAdjust, type Adjust, adjustNutrition, unitKey, normName, servingsOf, stepsFor } from '../../lib/stash';
import { useLang, useT } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { useTheme, withSection } from '../../lib/theme';

/** White round buttons on the photo, with a soft shadow so they stand out on light photos too. */
const HEADER_BTN = {
  backgroundColor: '#ffffff',
  shadowColor: '#000',
  shadowOpacity: 0.25,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 4,
} as const;

function RecipeScreen() {
  const t = useTheme();
  const tr = useT();
  const { id, reward } = useLocalSearchParams<{ id: string; reward?: string }>();
  const { getRecipe, deleteRecipe, cooks, updateRecipe, updateCook, stash, addToGrab, profile, recipes, session, shareRecipe } = useStore();
  const recipe = getRecipe(id);
  const [servings, setServings] = useState(recipe ? servingsOf(recipe) : 2);
  // Switching between the original and "My version" can change the servings.
  const baseServings = recipe ? servingsOf(recipe) : 2;
  useEffect(() => setServings(baseServings), [baseServings]);
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const lang = useLang();
  initFoods(normName);
  const [editSide, setEditSide] = useState<string | null>(null);
  // Typing how much of one ingredient you have rescales the whole recipe.
  const [editIng, setEditIng] = useState<number | null>(null);
  const [ingText, setIngText] = useState('');
  const [adj, setAdj] = useState<Adjust>({});
  // Estimating the calories of an ingredient you changed.
  const [kcalBusy, setKcalBusy] = useState(false);
  const [kcalFail, setKcalFail] = useState(false);
  const [sideText, setSideText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showReward, setShowReward] = useState(!!reward);
  const [openSwap, setOpenSwap] = useState<number | null>(null);
  const [aiBusy, setAiBusy] = useState<'swaps' | 'mine' | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [writingNote, setWritingNote] = useState(false);
  const [grabMsg, setGrabMsg] = useState<string | null>(null);
  const [photoMenu, setPhotoMenu] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  if (!recipe) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg, padding: 18, gap: 12 }}>
        <Txt variant="mute">{tr('recipe.gone')}</Txt>
        <Button title={tr('recipe.backToList')} onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }

  const factor = servings / servingsOf(recipe);
  /** Put a copy online and send the link with the phone's share sheet. */
  const share = async () => {
    if (!session) return setShareMsg(tr('share.signIn'));
    try {
      const link = shareLink(await shareRecipe(recipe.id));
      const text = tr('share.text', { title: recipe.title, link });
      if (Platform.OS === 'web') {
        await Clipboard.setStringAsync(link);
        setShareMsg(tr('share.copied', { link }));
      } else {
        await Share.share({ message: text });
      }
    } catch (e) {
      setShareMsg(e instanceof ShareSetupError ? tr('share.needsSetup') : tr('share.loadFailed'));
    }
  };
  /** You have this much of one ingredient: scale everything to match. */
  const saveIng = (base: number) => {
    const v = parseAmount(ingText);
    if (v && v > 0 && base > 0) setServings(Math.round(((servingsOf(recipe) * v) / base) * 100) / 100);
    setEditIng(null);
  };
  /** Change just this ingredient; the rest stays as it is. */
  const saveOnly = (i: number, raw: number) => {
    const v = parseAmount(ingText);
    if (v && v > 0 && raw > 0) {
      const k = v / (raw * factor);
      setAdj((a) => {
        const c = { ...a };
        if (Math.abs(k - 1) < 0.001) delete c[i];
        else c[i] = k;
        return c;
      });
      learnNutrition(ings[i]);
    }
    setEditIng(null);
  };
  const mine = !!(recipe.myVersion && recipe.useMyVersion);
  const { list: ings, swapped } = effectiveIngredients(recipe);
  const steps = stepsFor(recipe);
  const meal = mealOf(recipe, recipes, (name, how) => `${name}: ${how}`);
  const sides = recipe.sides ?? [];
  /** Your own portion of a side: the amounts above are for one serving. */
  const setSide = (sideId: string, scale: number) =>
    updateRecipe(recipe.id, { sides: sides.map((x) => (x.id === sideId ? { ...x, scale: Math.round(scale * 10000) / 10000 } : x)) });
  const keeps = keepsDaysFor(recipe);
  const setKeeps = (days: number) => {
    updateRecipe(recipe.id, { keepsDays: days });
    // Leftovers already in the fridge follow the new setting too.
    for (const c of cooks) if (c.recipeId === recipe.id && !c.side && !c.cleared && !c.deleted) updateCook(c.id, { keepsDays: days });
  };
  // Per serving for the whole plate, sides included.
  const n = adjustNutrition(meal.nutrition, ings, adj, servingsOf(recipe), recipe.unitNutrition);
  /** Get (once) the nutrition per unit of an ingredient, so its amount can change the calories. */
  const learnNutrition = async (ing: { name: string; amount: number | null; unit: string }) => {
    if (!meal.nutrition || !ing.amount || recipe.unitNutrition?.[unitKey(ing)]) return;
    setKcalFail(false);
    setKcalBusy(true);
    try {
      const [u] = await ingredientNutrition([{ name: ing.name, amount: ing.amount, unit: ing.unit }], profile.ai);
      if (!u) throw new Error('no estimate');
      const latest = getRecipe(recipe.id);
      updateRecipe(recipe.id, { unitNutrition: { ...(latest?.unitNutrition ?? {}), [unitKey(ing)]: u } });
    } catch {
      setKcalFail(true);
    } finally {
      setKcalBusy(false);
    }
  };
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
          <StatusBar style="light" />
          <PhotoPanel recipe={recipe} height={340 + insets.top} radius={36} topInset={insets.top + 50} style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
            <View style={{ position: 'absolute', left: 20, right: 20, top: insets.top + 10, flexDirection: 'row', justifyContent: 'space-between' }}>
              <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={HEADER_BTN} color="#1c1c1c" />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <IconButton name="share-social-outline" label={tr('share.button')} onPress={share} style={HEADER_BTN} color="#1c1c1c" />
                <IconButton name="camera-outline" label={tr('recipe.photo')} onPress={() => setPhotoMenu((x) => !x)} style={HEADER_BTN} color="#1c1c1c" />
                <IconButton name="create-outline" label="Edit recipe" onPress={() => router.push({ pathname: '/review', params: { id: recipe.id } })} style={HEADER_BTN} color="#1c1c1c" />
              </View>
            </View>
            <View style={{ padding: 20, paddingBottom: 22, gap: 6 }}>
              {timesCooked ? <Text style={{ color: '#e6e6e6', fontFamily: t.font.regular, fontSize: 13 }}>{tr('recipe.cookedTimes', { n: timesCooked })}</Text> : null}
              <Text style={{ color: '#ffffff', fontFamily: t.font.display, fontSize: 44, lineHeight: 48, textTransform: 'uppercase' }}>{recipe.title}</Text>
            </View>
          </PhotoPanel>

          <View style={{ padding: 18, gap: 14 }}>
            {photoMenu ? (
              <Card style={{ gap: 10 }}>
                <Txt variant="label">{tr('recipe.photo')}</Txt>
                <Txt variant="small">{tr('recipe.photoHint')}</Txt>
                <FoodPhotoMenu
                  onPhoto={(imageUrl) => {
                    updateRecipe(recipe.id, { imageUrl });
                    setPhotoMenu(false);
                  }}
                  onRemove={
                    recipe.imageUrl?.startsWith('data:')
                      ? () => {
                          updateRecipe(recipe.id, { imageUrl: null });
                          setPhotoMenu(false);
                        }
                      : undefined
                  }
                />
              </Card>
            ) : null}
            {showReward && reward ? (
              <Banner
                text={reward}
                action={<Button small kind="ghost" title={tr('common.nice')} onPress={() => setShowReward(false)} style={{ alignSelf: 'flex-start' }} />}
              />
            ) : null}
            {recipe.tags.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                {recipe.tags.map((tg) => (
                  <Chip key={tg} label={tg} small />
                ))}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { k: tr('recipe.time'), v: recipe.timeMinutes ? String(recipe.timeMinutes) : '–', u: recipe.timeMinutes ? ` ${tr('common.min')}` : '', soft: false },
                { k: tr('recipe.protein'), v: n?.protein != null ? String(Math.round(n.protein)) : '–', u: n?.protein != null ? ' g' : '', soft: true },
                { k: tr('recipe.kcal'), v: n?.kcal != null ? String(Math.round(n.kcal)) : '–', u: '', soft: false },
              ].map((x) => (
                <View key={x.k} style={{ flex: 1, backgroundColor: x.soft ? t.acc2 : t.card, borderRadius: t.r(20), paddingVertical: 12, paddingHorizontal: 14 }}>
                  <Text style={{ fontFamily: t.font.regular, fontSize: 12, color: x.soft ? t.onAcc2 : t.mute }}>{x.k}</Text>
                  <Text style={{ fontFamily: t.font.display, fontSize: 26, color: x.soft ? t.onAcc2 : t.ink }}>
                    {x.v}
                    <Text style={{ fontFamily: t.font.regular, fontSize: 13 }}>{x.u}</Text>
                  </Text>
                </View>
              ))}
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
              <Card style={{ gap: 6, backgroundColor: t.accSoft }}>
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

            <Card style={{ paddingBottom: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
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
                {tr('recipe.perServing', { kcal: Math.round(n.kcal), protein: Math.round(n.protein), carbs: Math.round(n.carbs), fat: Math.round(n.fat) })}
                {sides.length ? ` · ${tr('side.included')}` : ''}
              </Txt>
            ) : null}
            <Txt variant="small">{tr('recipe.holdToGrab')}</Txt>
            {Object.keys(adj).length && (kcalBusy || kcalFail) ? (
              <Txt variant="small" style={{ color: kcalFail ? t.gold : t.mute }}>
                {tr(kcalBusy ? 'recipe.kcalBusy' : 'recipe.kcalFail')}
              </Txt>
            ) : null}

            <View>
              {ings.map((raw, i) => {
                const ing = withAdjust([raw], adj[i] ? { 0: adj[i] } : undefined)[0];
                const options = mine ? undefined : recipe.ingredients[i]?.swaps;
                const isSwapped = swapped.has(i);
                const have = haveStatus(stash, ing, factor);
                return (
                  <View key={i} style={{ borderTopWidth: 1, borderTopColor: t.line }}>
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
                      <Pressable
                        style={{ flex: 1, minWidth: 120 }}
                        delayLongPress={350}
                        onLongPress={() => {
                          const r = addToGrab(recipe, [ing], factor);
                          setGrabMsg(tr(r.added ? 'recipe.addedOne' : 'recipe.haveOne', { name: ing.name }));
                        }}
                      >
                        <Txt style={{ fontFamily: t.font.bold, opacity: ticked.has(i) ? 0.5 : 1, color: isSwapped ? t.accDark : t.ink }}>
                          {ing.name}
                        </Txt>
                        {isSwapped ? (
                          <Txt variant="small" style={{ color: t.accDark }}>
                            {tr('swap.instead', { name: recipe.ingredients[i].name })}
                          </Txt>
                        ) : ing.note && (ing.amount != null || ing.note.length > 14) ? (
                          <Txt variant="small">{ing.note}</Txt>
                        ) : null}
                        {adj[i] ? (
                          <Pressable
                            hitSlop={6}
                            onPress={() =>
                              setAdj((a) => {
                                const c = { ...a };
                                delete c[i];
                                return c;
                              })
                            }
                          >
                            <Txt variant="small" style={{ color: t.ink, fontFamily: t.font.semibold }}>
                              {tr('recipe.ownAmount', { amount: scaleIngredient(raw, factor) })}
                            </Txt>
                          </Pressable>
                        ) : null}
                        {have !== 'none' ? (
                          <Txt variant="small" style={{ color: have === 'all' ? t.good : t.gold }}>
                            {have === 'all' ? tr('recipe.inStash') : tr('recipe.someInStash')}
                          </Txt>
                        ) : null}
                        {have === 'none'
                          ? (() => {
                              const alt = standInsFor(ing.name).find((f) => findInStash(stash, { name: f.en, unit: '' }));
                              return alt ? (
                                <Txt variant="small" style={{ color: t.gold }}>
                                  {tr('recipe.standIn', { name: foodName(alt, lang) })}
                                </Txt>
                              ) : null;
                            })()
                          : null}
                      </Pressable>
                      <Pressable
                        disabled={!ing.amount || isSpice(ing)}
                        hitSlop={6}
                        accessibilityLabel={tr('recipe.haveAmount')}
                        onPress={() => {
                          setIngText(formatAmount((ing.amount ?? 0) * factor, ing.unit));
                          setEditIng(editIng === i ? null : i);
                        }}
                        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, maxWidth: '40%', flexShrink: 1 })}
                      >
                        <Txt
                          variant="mute"
                          style={{
                            textAlign: 'right',
                            fontFamily: t.font.semibold,
                            ...(ing.amount && !isSpice(ing) ? { textDecorationLine: 'underline', textDecorationStyle: 'dotted' } : null),
                          }}
                        >
                          {isSpice(ing) && ing.amount != null ? '~' : ''}
                          {ing.amount == null && (ing.note?.length ?? 0) > 14 ? tr('recipe.toTaste') : scaleIngredient(ing, factor)}
                        </Txt>
                      </Pressable>
                      {options?.length ? (
                        <Pressable
                          onPress={() => setOpenSwap(openSwap === i ? null : i)}
                          hitSlop={8}
                          accessibilityLabel={tr('swap.title')}
                          style={{ padding: 6, borderRadius: 10, backgroundColor: isSwapped || openSwap === i ? t.accSoft : t.surf }}
                        >
                          <Icon name="swap-horizontal" size={18} color={isSwapped ? t.accInk : t.mute} />
                        </Pressable>
                      ) : null}
                    </View>
                    {editIng === i && ing.amount && raw.amount ? (
                      <View style={{ gap: 8, paddingBottom: 12, paddingLeft: 38 }}>
                        <Txt variant="small">{tr('recipe.haveAmountText', { name: ing.name, unit: ing.unit })}</Txt>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Input
                            value={ingText}
                            onChangeText={setIngText}
                            keyboardType="decimal-pad"
                            autoFocus
                            onSubmitEditing={() => saveOnly(i, raw.amount!)}
                            style={{ width: 90, textAlign: 'center' }}
                          />
                          <Txt variant="small">{ing.unit}</Txt>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <Button small kind="secondary" title={tr('recipe.onlyThis')} onPress={() => saveOnly(i, raw.amount!)} style={{ flex: 1 }} />
                          <Button small title={tr('recipe.scaleAll')} onPress={() => saveIng(ing.amount!)} style={{ flex: 1 }} />
                        </View>
                      </View>
                    ) : null}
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
                                  borderColor: on ? t.night : t.line,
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
            </Card>

            <Card style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Txt variant="h2" style={{ flex: 1 }}>
                  {tr('side.title')}
                </Txt>
                <Button small kind="secondary" icon="add" title={tr('side.add')} onPress={() => router.push({ pathname: '/side', params: { id: recipe.id } })} />
              </View>
              {!sides.length ? <Txt variant="small">{tr('side.none')}</Txt> : <Txt variant="small">{tr('side.portionHint')}</Txt>}
              {sides.map((side) => {
                const per = sidePerServing(side, recipes);
                const sn = sideNutrition(side, recipes);
                const main = side.recipeId ? undefined : per.find((i) => i.amount);
                const saveTyped = () => {
                  const k = scaleForAmount(side, parseAmount(sideText) ?? NaN);
                  if (k) setSide(side.id, k);
                  setEditSide(null);
                };
                return (
                  <View key={side.id} style={{ borderTopWidth: 1, borderTopColor: t.line }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
                    <Pressable
                      style={{ flex: 1 }}
                      onPress={() => {
                        if (side.recipeId) return router.push(`/recipe/${side.recipeId}`);
                        if (!main) return;
                        setSideText(scaleIngredient(main, 1).replace(/\s*[^\d.,½¼¾⅓⅔]+$/, ''));
                        setEditSide(editSide === side.id ? null : side.id);
                      }}
                    >
                      <Txt style={{ fontFamily: t.font.bold }}>
                        {sideName(side, lang)}
                        {side.recipeId ? <Txt variant="small"> · {tr('side.yourRecipe')}</Txt> : null}
                      </Txt>
                      <Txt variant="small" numberOfLines={2}>
                        {[per.map((i) => `${showFoodName(i.name, lang)} ${scaleIngredient(i, 1)}`.trim()).join(', '), sn ? tr('side.kcalPer', { n: Math.round(sn.kcal) }) : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </Txt>
                    </Pressable>
                    <IconButton
                      name="remove"
                      label={tr('side.less')}
                      onPress={() => setSide(side.id, stepSide(side, -1))}
                      style={{ width: 32, height: 32, backgroundColor: t.surf }}
                    />
                    <IconButton
                      name="add"
                      label={tr('side.more')}
                      onPress={() => setSide(side.id, stepSide(side, 1))}
                      style={{ width: 32, height: 32, backgroundColor: t.surf }}
                    />
                    <Pressable
                      hitSlop={8}
                      accessibilityLabel={tr('side.remove')}
                      onPress={() => updateRecipe(recipe.id, { sides: sides.filter((x) => x.id !== side.id) })}
                    >
                      <Icon name="close-circle" size={20} color={t.mute} />
                    </Pressable>
                  </View>
                  {editSide === side.id && main ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10 }}>
                      <Txt variant="small" style={{ flex: 1 }}>
                        {tr('side.typeAmount', { name: main.name, unit: main.unit })}
                      </Txt>
                      <Input
                        value={sideText}
                        onChangeText={setSideText}
                        keyboardType="decimal-pad"
                        autoFocus
                        onSubmitEditing={saveTyped}
                        style={{ width: 90, textAlign: 'center' }}
                      />
                      <Button small title={tr('common.save')} onPress={saveTyped} />
                    </View>
                  ) : null}
                  </View>
                );
              })}
            </Card>

            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}>
              <Icon name="snow-outline" size={20} color={t.ink} />
              <View style={{ flex: 1 }}>
                <Txt variant="label">{tr('keeps.title')}</Txt>
                <Txt variant="small">{tr(recipe.keepsDays ? 'keeps.yours' : 'keeps.guess')}</Txt>
              </View>
              <Stepper value={keeps} onChange={setKeeps} min={1} max={7} />
            </Card>

            {aiError ? <Banner kind="error" text={aiError} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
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

            <Txt variant="h2" style={{ marginTop: 10 }}>
              {tr('recipe.steps')}
            </Txt>
            {!mine && recipe.stepsGenerated ? <Txt variant="small">{tr('recipe.generated')}</Txt> : null}
            {steps.map((s, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: t.night, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt variant="label" style={{ color: t.onNight }}>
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
        <View style={{ paddingHorizontal: 20, paddingBottom: 12, paddingTop: 6, gap: 8 }}>
          {shareMsg ? (
            <Banner text={shareMsg} action={<Button small kind="ghost" title={tr('common.nice')} onPress={() => setShareMsg(null)} />} />
          ) : null}
          {grabMsg ? (
            <Banner
              text={grabMsg}
              action={
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button small kind="secondary" title={tr('recipe.openStash')} onPress={() => router.push('/stash')} />
                  <Button small kind="ghost" title={tr('common.nice')} onPress={() => setGrabMsg(null)} />
                </View>
              }
            />
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, backgroundColor: t.night, borderRadius: t.r(34), padding: 8 }}>
            <Button
              title={tr('recipe.startCooking')}
              icon="play"
              onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id, servings: String(servings), ...(Object.keys(adj).length ? { adj: JSON.stringify(adj) } : {}) } })}
              style={{ flex: 1 }}
            />
            <IconButton
              name="cart-outline"
              label={tr('recipe.addMissing')}
              onPress={() => {
                const r = addToGrab(recipe, withAdjust(meal.ingredients, adj), factor);
                setGrabMsg(r.added ? tr('recipe.addedToGrab', { n: r.added, skipped: r.skipped }) : tr('recipe.haveAll'));
              }}
              style={{ width: 52, height: 52, borderRadius: t.r(26), backgroundColor: t.dark ? '#444444' : '#333333' }}
              color="#ffffff"
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

export default withSection('recipes', RecipeScreen);
