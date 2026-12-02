import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Checkbox, Icon, IconButton, ProgressBar, Txt } from '../../components/ui';
import { levelFromXp } from '../../lib/game';
import { scaleIngredient } from '../../lib/quantities';
import { useStore, type Reward } from '../../lib/store';
import { FONT, useTheme } from '../../lib/theme';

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
        if (Platform.OS !== 'web') {
          Vibration.vibrate([0, 500, 300, 500, 300, 500]);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
      }
    }, 500);
    return () => clearInterval(iv);
  }, [running]);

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
        <Text style={{ fontFamily: FONT.heavy, fontSize: 16, color: done ? '#fff' : t.ink }}>
          {done ? "Time's up! Tap to reset" : running ? `${fmt(left)} · pause` : started ? `${fmt(left)} · resume` : `Start timer · ${minutes} min`}
        </Text>
      </Pressable>
      {started && !running && !done ? <Button kind="ghost" small title="Reset" onPress={() => setLeft(total)} /> : null}
    </View>
  );
}

const PORTIONS = [
  { label: 'Small', value: 0.5, sub: '½ portion' },
  { label: 'Normal', value: 1, sub: '1 portion' },
  { label: 'Big', value: 1.5, sub: '1½ portions' },
  { label: 'Seconds', value: 2, sub: '2 portions' },
];

export default function CookMode() {
  const t = useTheme();
  const { id, servings: servingsParam } = useLocalSearchParams<{ id: string; servings?: string }>();
  const { getRecipe, logCook, profile } = useStore();
  const recipe = getRecipe(id);
  const servings = Number(servingsParam) || recipe?.servings || 1;
  const [step, setStep] = useState(0);
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [phase, setPhase] = useState<'cooking' | 'ate' | 'done'>('cooking');
  const [portion, setPortion] = useState(1);
  const [reward, setReward] = useState<Reward | null>(null);

  if (!recipe) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg, padding: 18 }}>
        <Txt variant="mute">Recipe not found.</Txt>
      </SafeAreaView>
    );
  }

  const factor = servings / recipe.servings;
  const steps = recipe.steps.length ? recipe.steps : [{ text: 'Cook it your way!', minutes: null, ingredients: [] }];
  const total = steps.length;
  const current = steps[step];
  const stepIngs = (current.ingredients ?? []).map((i) => ({ i, ing: recipe.ingredients[i] })).filter((x) => x.ing);
  const kcal = recipe.nutrition?.kcal ?? null;

  const exit = () => (router.canGoBack() ? router.back() : router.replace(`/recipe/${recipe.id}`));

  if (phase === 'ate') {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <KeepAwake />
        <View style={{ flex: 1, padding: 18, gap: 14, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconButton name="chevron-back" label="Back to steps" onPress={() => setPhase('cooking')} />
            <Txt variant="title">All done!</Txt>
          </View>
          <Txt variant="h1">How much did you eat?</Txt>
          <Txt variant="mute">
            You made {servings} {servings === 1 ? 'serving' : 'servings'}. What's left over will show up in your Stash later.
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
                    borderRadius: 16,
                    borderWidth: 2,
                    borderBottomWidth: 5,
                    borderColor: on ? t.acc : t.line,
                    backgroundColor: on ? t.accSoft : t.card,
                    gap: 2,
                  }}
                >
                  <Txt variant="title">{p.label}</Txt>
                  <Txt variant="small">
                    {p.sub}
                    {kcal ? ` · ${Math.round(kcal * p.value)} kcal` : ''}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
          <Pressable onPress={() => setPortion(0)}>
            <Txt variant="small" style={{ textDecorationLine: 'underline', color: portion === 0 ? t.acc : t.mute }}>
              I didn't eat any yet
            </Txt>
          </Pressable>
          <View style={{ flex: 1 }} />
          <Button
            title="Finish & collect XP"
            icon="trophy"
            onPress={() => {
              const r = logCook({
                recipeId: recipe.id,
                recipeTitle: recipe.title,
                cookedAt: Date.now(),
                servingsMade: servings,
                portionsEaten: portion,
                kcalPerServing: kcal,
              });
              setReward(r);
              setPhase('done');
            }}
          />
        </View>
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
          <Text style={{ fontSize: 72, marginTop: 30 }}>{levelledUp ? '🏆' : '🎉'}</Text>
          <Txt variant="h1" style={{ textAlign: 'center' }}>
            {levelledUp ? `Level up! You're level ${after.level}` : 'Nicely done!'}
          </Txt>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ backgroundColor: t.accSoft, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center' }}>
              <Text style={{ fontFamily: FONT.black, fontSize: 26, color: t.xp }}>+{reward.xp}</Text>
              <Txt variant="small">XP</Txt>
            </View>
            <View style={{ backgroundColor: t.goldSoft, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center' }}>
              <Text style={{ fontFamily: FONT.black, fontSize: 26, color: t.gold }}>+{reward.coins}</Text>
              <Txt variant="small">coins</Txt>
            </View>
          </View>
          <View style={{ width: '100%', gap: 6 }}>
            <ProgressBar value={after.into / after.needed} height={14} />
            <Txt variant="small" style={{ textAlign: 'center' }}>
              {after.into} / {after.needed} XP to level {after.level + 1}
            </Txt>
          </View>
          <View style={{ width: '100%', gap: 6 }}>
            {reward.lines.map((l) => (
              <Txt key={l} variant="mute">
                • {l}
              </Txt>
            ))}
            {left > 0 ? <Txt variant="mute">• {left} {left === 1 ? 'portion' : 'portions'} left over</Txt> : null}
          </View>
          <Button title="Done" onPress={() => router.dismissTo(`/recipe/${recipe.id}`)} style={{ alignSelf: 'stretch', marginTop: 10 }} />
        </ScrollView>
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
            Step {step + 1} of {total}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.accSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}>
            <Icon name="sunny-outline" size={16} color={t.acc} />
            <Text style={{ fontFamily: FONT.bold, fontSize: 12, color: t.accDark }}>Screen stays on</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 18, marginTop: 14 }}>
          {steps.map((_, i) => (
            <Pressable key={i} onPress={() => setStep(i)} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: i <= step ? t.acc : t.line }} />
          ))}
        </View>
        <ScrollView contentContainerStyle={{ padding: 18, gap: 18 }}>
          <Txt style={{ fontFamily: FONT.heavy, fontSize: 26, lineHeight: 34 }}>{current.text}</Txt>
          {current.minutes ? <Timer key={step} minutes={current.minutes} /> : null}
          {stepIngs.length ? (
            <View>
              <Txt variant="small" style={{ fontFamily: FONT.bold, marginBottom: 4 }}>
                For this step, tick when added
              </Txt>
              {stepIngs.map(({ i, ing }) => {
                const k = `${step}:${i}`;
                return (
                  <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1.5, borderBottomColor: t.line }}>
                    <Checkbox checked={!!ticked[k]} onChange={() => setTicked((s) => ({ ...s, [k]: !s[k] }))} />
                    <Txt style={{ flex: 1, fontFamily: FONT.bold, opacity: ticked[k] ? 0.5 : 1 }}>{ing.name}</Txt>
                    <Txt variant="small">{scaleIngredient(ing, factor)}</Txt>
                  </View>
                );
              })}
            </View>
          ) : null}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 12, padding: 18, borderTopWidth: 2, borderTopColor: t.line }}>
          <Button kind="secondary" title="Back" disabled={step === 0} onPress={() => setStep((s) => Math.max(0, s - 1))} style={{ flex: 1 }} />
          <Button
            title={step === total - 1 ? 'Finish' : 'Next step'}
            icon={step === total - 1 ? 'checkmark' : undefined}
            onPress={() => (step === total - 1 ? setPhase('ate') : setStep((s) => s + 1))}
            style={{ flex: 2 }}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
