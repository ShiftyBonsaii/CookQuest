import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, Text, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Checkbox, Chip, Icon, IconButton, ProgressBar, Stepper, Txt, hapticsEnabled } from '../../components/ui';
import { Confetti } from '../../components/Confetti';
import { FoodPhotoMenu } from '../../components/game';
import { levelFromXp } from '../../lib/game';
import { playBell } from '../../lib/sound';
import { scaleIngredient } from '../../lib/quantities';
import { mealOf, sideKeepsDays, sideNutrition, sidePerServing } from '../../lib/sides';
import { servingsOf, stepsFor, unclearUse, withAdjust, adjustNutrition, type Adjust } from '../../lib/stash';
import type { StashItem } from '../../lib/types';
import { useLang, useT } from '../../lib/i18n';
import { showFoodName } from '../../lib/foods';
import { useStore, type Reward } from '../../lib/store';
import { useTheme, withSection } from '../../lib/theme';

function KeepAwake() {
  useKeepAwake();
  return null;
}

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function Timer({ minutes }: { minutes: number }) {
  const t = useTheme();
  const tr = useT();
  const { profile } = useStore();
  const bell = profile.shop.timerSound === 'bell' && profile.shop.owned.includes('sound.bell');
  const total = Math.round(minutes * 60);
  const [left, setLeft] = useState(total);
  const [running, setRunning] = useState(false);
  const endAt = useRef(0);

  useEffect(() => {
    setLeft(total);
    setRunning(false);
  }, [total]);

  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => {
      const remaining = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) {
        setRunning(false);
        if (bell) playBell();
        if (Platform.OS !== 'web') {
          Vibration.vibrate([0, 500, 300, 500, 300, 500]);
          if (hapticsEnabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      }
    }, 500);
    return () => clearInterval(iv);
  }, [running, bell]);

  const done = left === 0;
  const started = left !== total;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <Pressable
        onPress={() => {
          if (done) {
            setLeft(total);
            return;
          }
          if (running) setRunning(false);
          else {
            endAt.current = Date.now() + left * 1000;
            setRunning(true);
          }
        }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: done ? t.good : running ? t.accSoft : t.surf,
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderRadius: 14,
        }}
      >
        <Icon name={done ? 'alarm' : running ? 'pause' : 'timer-outline'} size={20} color={done ? '#fff' : t.ink} />
        <Text style={{ fontFamily: t.font.heavy, fontSize: 16, color: done ? '#fff' : t.ink }}>
          {done
            ? tr('cook.timerDone')
            : running
              ? tr('cook.timerPause', { time: fmt(left) })
              : started
                ? tr('cook.timerResume', { time: fmt(left) })
                : tr('cook.timerStart', { n: minutes })}
        </Text>
      </Pressable>
      {started && !running && !done ? <Button kind="ghost" small title={tr('cook.reset')} onPress={() => setLeft(total)} /> : null}
    </View>
  );
}

const PORTIONS = [
  { label: 'cook.small', value: 0.5, sub: 'cook.half' },
  { label: 'cook.normal', value: 1, sub: 'cook.one' },
  { label: 'cook.big', value: 1.5, sub: 'cook.oneHalf' },
  { label: 'cook.seconds', value: 2, sub: 'cook.two' },
] as const;

function CookMode() {
  const t = useTheme();
  const tr = useT();
  const lang = useLang();
  const { id, servings: servingsParam, adj: adjParam } = useLocalSearchParams<{ id: string; servings?: string; adj?: string }>();
  const { getRecipe, logCook, profile, takeFromStash, putStash, removeStash, stash, updateCook, updateRecipe, recipes, addSideLeftovers } = useStore();
  const [extraSides, setExtraSides] = useState<Record<string, number>>({});
  const recipe = getRecipe(id);
  const servings = Number(servingsParam) || (recipe ? servingsOf(recipe) : 1);
  const [step, setStep] = useState(0);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [phase, setPhase] = useState<'cooking' | 'ate' | 'done'>('cooking');
  const [portion, setPortion] = useState(1);
  const [reward, setReward] = useState<Reward | null>(null);
  const [dishPhoto, setDishPhoto] = useState<string | null>(null);
  const [usedUp, setUsedUp] = useState<StashItem[] | null>(null);
  // Used, but we can't tell how much is left: you say if they're gone.
  const [unclear, setUnclear] = useState<StashItem[]>([]);

  if (!recipe) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg, padding: 18 }}>
        <Txt variant="mute">{tr('cook.notFound')}</Txt>
      </SafeAreaView>
    );
  }

  const factor = servings / servingsOf(recipe);
  // The recipe plus its side dishes, as one meal.
  const meal = mealOf(recipe, recipes, (name, how) => tr('side.step', { name, how }).trim());
  // Your own amounts for single ingredients, from the recipe screen.
  let adj: Adjust | undefined;
  try {
    adj = adjParam ? (JSON.parse(adjParam) as Adjust) : undefined;
  } catch {
    adj = undefined;
  }
  const ings = withAdjust(meal.ingredients, adj);
  const mainSteps = stepsFor(recipe);
  const steps = [
    ...(mainSteps.length ? [] : [{ text: tr('cook.yourWay'), minutes: null, ingredients: [] }]),
    ...meal.steps,
  ];
  const total = steps.length;
  const current = steps[step];
  const stepIngs = (current.ingredients ?? []).map((i) => ({ i, ing: ings[i] })).filter((x) => x.ing);
  const nutrition = adjustNutrition(meal.nutrition, meal.ingredients, adj, servingsOf(recipe), recipe.unitNutrition);
  const kcal = nutrition?.kcal ?? null;

  const exit = () => (router.canGoBack() ? router.back() : router.replace(`/recipe/${recipe.id}`));

  if (phase === 'ate') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <KeepAwake />
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 18, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconButton name="chevron-back" label="Back to steps" onPress={() => setPhase('cooking')} />
            <Txt variant="title">{tr('cook.allDone')}</Txt>
          </View>
          <Txt variant="h1">{tr('cook.howMuch')}</Txt>
          <Txt variant="mute">
            {tr('cook.made', { n: Math.round(servings * 10) / 10 })}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {PORTIONS.map((p) => {
              const on = portion === p.value;
              return (
                <Pressable
                  key={p.value}
                  onPress={() => setPortion(p.value)}
                  style={{
                    width: '47%',
                    flexGrow: 1,
                    padding: 14,
                    borderRadius: t.r(22),
                    backgroundColor: on ? t.acc : t.card,
                    gap: 2,
                  }}
                >
                  <Txt variant="title" style={on ? { color: t.onAcc } : undefined}>
                    {tr(p.label)}
                  </Txt>
                  <Txt variant="small" style={on ? { color: t.onAcc } : undefined}>
                    {tr(p.sub)}
                    {kcal ? ` · ${Math.round(kcal * p.value)} kcal` : ''}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
          <Pressable onPress={() => setPortion(0)}>
            <Txt variant="small" style={{ textDecorationLine: 'underline', color: portion === 0 ? t.accInk : t.mute }}>
              {tr('cook.noneYet')}
            </Txt>
          </Pressable>
          {recipe.sides?.length ? (
            <View style={{ gap: 6, marginTop: 6 }}>
              <Txt variant="label">{tr('side.extraTitle')}</Txt>
              <Txt variant="small">{tr('side.extraHint')}</Txt>
              {recipe.sides.map((sd) => (
                <View key={sd.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.card, borderRadius: t.r(18), paddingVertical: 8, paddingHorizontal: 14 }}>
                  <Txt style={{ flex: 1, fontFamily: t.font.semibold }} numberOfLines={1}>
                    {sd.name}
                  </Txt>
                  <Stepper value={extraSides[sd.id] ?? 0} onChange={(n) => setExtraSides((x) => ({ ...x, [sd.id]: n }))} min={0} max={10} />
                  <Txt variant="small" numberOfLines={1} style={{ width: 64 }}>
                    {tr('side.portionsShort')}
                  </Txt>
                </View>
              ))}
            </View>
          ) : null}
          <View style={{ flex: 1 }} />
          <Button
            title={tr('cook.collect')}
            icon="trophy"
            onPress={() => {
              const r = logCook({
                recipeId: recipe.id,
                recipeTitle: recipe.title,
                cookedAt: Date.now(),
                servingsMade: servings,
                portionsEaten: portion,
                kcalPerServing: kcal,
                nutrition,
                emoji: recipe.emoji,
                imageUrl: recipe.imageUrl ?? null,
              });
              // Extra sides become their own leftovers, and come out of the Stash too.
              const extras = (recipe.sides ?? []).filter((sd) => (extraSides[sd.id] ?? 0) > 0);
              addSideLeftovers(
                extras.map((sd) => {
                  const sn = sideNutrition(sd, recipes);
                  const sideRecipe = sd.recipeId ? recipes.find((x) => x.id === sd.recipeId) : undefined;
                  return {
                    recipeId: sd.recipeId ?? recipe.id,
                    recipeTitle: sd.name,
                    cookedAt: Date.now(),
                    servingsMade: extraSides[sd.id],
                    portionsEaten: 0,
                    kcalPerServing: sn?.kcal ?? null,
                    nutrition: sn,
                    keepsDays: sideKeepsDays(sd, recipes),
                    imageUrl: sideRecipe?.imageUrl ?? null,
                  };
                }),
              );
              const used = [
                ...ings.map((i) => ({ ...i, amount: i.amount == null ? null : i.amount * factor })),
                ...extras.flatMap((sd) => sidePerServing(sd, recipes).map((i) => ({ ...i, amount: i.amount == null ? null : i.amount * extraSides[sd.id] }))),
              ];
              setUnclear(unclearUse(stash, used));
              setUsedUp(takeFromStash(used, 1));
              setReward(r);
              setPhase('done');
            }}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (phase === 'done' && reward) {
    const after = levelFromXp(profile.xp);
    const levelledUp = after.level > reward.levelBefore;
    const left = Math.max(0, servings - portion);
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 16, alignItems: 'center', maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: t.acc, alignItems: 'center', justifyContent: 'center', marginTop: 30 }}>
            <Icon name={levelledUp ? 'trophy-outline' : 'checkmark-done'} size={54} color={t.onAcc} />
          </View>
          <Txt variant="h1" style={{ textAlign: 'center' }}>
            {levelledUp ? tr('cook.levelUp', { n: after.level }) : tr('cook.nice')}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ backgroundColor: t.accSoft, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center' }}>
              <Text style={{ fontFamily: t.font.black, fontSize: 26, color: t.xp }}>+{reward.xp}</Text>
              <Txt variant="small">XP</Txt>
            </View>
            <View style={{ backgroundColor: t.goldSoft, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center' }}>
              <Text style={{ fontFamily: t.font.black, fontSize: 26, color: t.gold }}>+{reward.coins}</Text>
              <Txt variant="small">{tr('game.coins')}</Txt>
            </View>
          </View>
          <View style={{ width: '100%', gap: 6 }}>
            <ProgressBar value={after.into / after.needed} height={14} />
            <Txt variant="small" style={{ textAlign: 'center' }}>
              {tr('cook.toLevel', { into: after.into, needed: after.needed, n: after.level + 1 })}
            </Txt>
          </View>
          <View style={{ width: '100%', gap: 6 }}>
            {reward.lines.map((l) => (
              <Txt key={l} variant="mute">
                • {l}
              </Txt>
            ))}
            {left > 0 ? <Txt variant="mute">• {tr('cook.leftOver', { n: left })}</Txt> : null}
          </View>
          <View style={{ alignSelf: 'stretch', backgroundColor: t.card, borderRadius: t.r(20), padding: 14, gap: 10 }}>
            {dishPhoto ? <Image source={{ uri: dishPhoto }} style={{ width: '100%', height: 200, borderRadius: t.r(14) }} resizeMode="cover" /> : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="camera-outline" size={20} color={t.ink} />
              <Txt variant="label" style={{ flex: 1 }}>
                {dishPhoto ? tr('cook.photoSaved') : tr('cook.photoAsk')}
              </Txt>
            </View>
            <FoodPhotoMenu
              onPhoto={(photo) => {
                setDishPhoto(photo);
                if (reward.cookId) updateCook(reward.cookId, { imageUrl: photo });
                updateRecipe(recipe.id, { imageUrl: photo });
              }}
            />
          </View>
          {usedUp && usedUp.length ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', backgroundColor: t.surf, borderRadius: 14, padding: 12 }}>
              <Icon name="basket-outline" size={20} color={t.mute} />
              <Txt variant="small" style={{ flex: 1 }}>
                {tr('cook.usedFromStash', { n: usedUp.length })}
              </Txt>
              <Button
                kind="ghost"
                small
                title={tr('common.undo')}
                onPress={() => {
                  putStash(usedUp.map((x) => ({ ...x, updatedAt: Date.now() })));
                  setUsedUp([]);
                }}
              />
            </View>
          ) : null}
          {unclear.length ? (
            <View style={{ gap: 8, alignSelf: 'stretch', backgroundColor: t.surf, borderRadius: 14, padding: 12 }}>
              <Txt variant="small">{tr('cook.unclear')}</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {unclear.map((x) => (
                  <Chip
                    key={x.id}
                    label={showFoodName(x.name, lang)}
                    onPress={() => {
                      removeStash([x.id]);
                      setUnclear((u) => u.filter((y) => y.id !== x.id));
                    }}
                  />
                ))}
              </View>
            </View>
          ) : null}
          <Button title={tr('cook.done')} onPress={() => router.dismissTo(`/recipe/${recipe.id}`)} style={{ alignSelf: 'stretch', marginTop: 10 }} />
        </ScrollView>
        {profile.shop.confetti && profile.shop.owned.includes('confetti') ? <Confetti /> : null}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeepAwake />
      <View style={{ flex: 1, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 10 }}>
          <IconButton name="close" label="Stop cooking" onPress={exit} />
          <Txt variant="title" style={{ flex: 1, fontSize: 18 }}>
            {tr('cook.step', { n: step + 1, total })}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.accSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}>
            <Icon name="sunny-outline" size={16} color={t.accInk} />
            <Text style={{ fontFamily: t.font.bold, fontSize: 12, color: t.accDark }}>{tr('cook.awake')}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 18, marginTop: 14 }}>
          {steps.map((_, i) => (
            <Pressable key={i} onPress={() => setStep(i)} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: i <= step ? t.acc : t.line }} />
          ))}
        </View>
        <ScrollView contentContainerStyle={{ padding: 18, gap: 18 }}>
          <Txt style={{ fontFamily: t.font.heavy, fontSize: 26, lineHeight: 34 }}>{current.text}</Txt>
          {current.minutes ? <Timer key={step} minutes={current.minutes} /> : null}
          {stepIngs.length ? (
            <View>
              <Txt variant="small" style={{ fontFamily: t.font.bold, marginBottom: 4 }}>
                {tr('cook.tick')}
              </Txt>
              {stepIngs.map(({ i, ing }) => {
                const k = `${step}:${i}`;
                return (
                  <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1.5, borderBottomColor: t.line }}>
                    <Checkbox checked={!!ticked[k]} onChange={() => setTicked((s) => ({ ...s, [k]: !s[k] }))} />
                    <View style={{ flex: 1, minWidth: 120 }}>
                      <Txt style={{ fontFamily: t.font.bold, opacity: ticked[k] ? 0.5 : 1 }}>{ing.name}</Txt>
                      {ing.amount == null && (ing.note?.length ?? 0) > 14 ? <Txt variant="small">{ing.note}</Txt> : null}
                    </View>
                    <Txt variant="small" style={{ maxWidth: '40%', textAlign: 'right' }}>
                      {ing.amount == null && (ing.note?.length ?? 0) > 14 ? tr('recipe.toTaste') : scaleIngredient(ing, factor)}
                    </Txt>
                  </View>
                );
              })}
            </View>
          ) : null}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 12, padding: 18, borderTopWidth: 2, borderTopColor: t.line }}>
          <Button kind="secondary" title={tr('common.back')} disabled={step === 0} onPress={() => setStep((s) => Math.max(0, s - 1))} style={{ flex: 1 }} />
          <Button
            title={step === total - 1 ? tr('cook.finish') : tr('cook.next')}
            icon={step === total - 1 ? 'checkmark' : undefined}
            onPress={() => (step === total - 1 ? setPhase('ate') : setStep((s) => s + 1))}
            style={{ flex: 2 }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

export default withSection('recipes', CookMode);
