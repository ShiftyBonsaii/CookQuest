import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Banner, Button, Card, Chip, Input, Screen, Segmented, TopBar, Txt } from '../components/ui';
import { errorText } from '../lib/ai/errors';
import { estimateMeal } from '../lib/ai/food';
import { isBuiltInRoast, roastText } from '../lib/roast';
import { addDays } from '../lib/goals';
import { useLang, useT } from '../lib/i18n';
import { newId, useStore } from '../lib/store';
import { useTheme, withSection } from '../lib/theme';
import type { Nutrition, OutPlace } from '../lib/types';

const PLACES: OutPlace[] = ['restaurant', 'fastfood', 'cafe', 'takeaway', 'snack'];

/** Log food you didn't cook: AI estimates the calories and adds a playful line. */
function EatOutScreen() {
  const t = useTheme();
  const tr = useT();
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { profile, logs, putLog, removeLog } = useStore();
  const existing = id ? logs.find((l) => l.id === id) : undefined;
  const [place, setPlace] = useState<OutPlace>(existing?.place ?? 'restaurant');
  const [what, setWhat] = useState(existing?.what ?? '');
  const [when, setWhen] = useState<'today' | 'yesterday'>('today');
  const [nutrition, setNutrition] = useState<Nutrition | null>(existing?.nutrition ?? null);
  const [kcalText, setKcalText] = useState(existing?.nutrition ? String(existing.nutrition.kcal) : '');
  const [roast, setRoast] = useState(existing ? roastText(existing, lang) : '');
  const [roasts, setRoasts] = useState(existing?.roasts);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noKey = profile.ai.provider === 'gemini' ? !profile.ai.geminiKey : !profile.ai.claudeKey;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/stats'));

  async function estimate() {
    setBusy(true);
    setError(null);
    try {
      const r = await estimateMeal(what, place, profile.ai, lang === 'cs' ? 'Czech' : 'English');
      setNutrition(r.nutrition);
      setKcalText(String(r.nutrition.kcal));
      setRoast(r.roast);
      setRoasts(r.roasts);
    } catch (e) {
      setError(errorText(e, tr));
    } finally {
      setBusy(false);
    }
  }

  const save = () => {
    const kcal = Number(kcalText.replace(',', '.'));
    const n: Nutrition | null = isFinite(kcal) && kcal > 0
      ? nutrition && nutrition.kcal === kcal
        ? nutrition
        : nutrition
          ? { ...nutrition, kcal: Math.round(kcal) }
          : { kcal: Math.round(kcal), protein: 0, carbs: 0, fat: 0, fibre: 0 }
      : null;
    const now = Date.now();
    putLog({
      id: existing?.id ?? newId(),
      updatedAt: now,
      at: existing?.at ?? (when === 'today' ? now : addDays(now, -1)),
      type: 'out',
      place,
      what: what.trim(),
      nutrition: n,
      // No AI line: the built-in one is picked when shown, in the app language.
      roast: roast && !isBuiltInRoast(roast) ? roast : '',
      ...(roast && roasts ? { roasts } : {}),
    });
    back();
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={existing ? tr('out.edit') : tr('out.title')} onBack={back} />
      <View style={{ gap: 12 }}>
        <Txt variant="label">{tr('out.where')}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {PLACES.map((p) => (
            <Chip key={p} label={tr(`place.${p}`)} active={place === p} onPress={() => setPlace(p)} />
          ))}
        </View>
        <Txt variant="label">{tr('out.what')}</Txt>
        <Input value={what} onChangeText={setWhat} placeholder={tr('out.whatPh')} multiline />
        {!existing ? (
          <Segmented
            options={[
              { label: tr('workout.today'), value: 'today' as const },
              { label: tr('workout.yesterday'), value: 'yesterday' as const },
            ]}
            value={when}
            onChange={setWhen}
          />
        ) : null}
        {!noKey ? (
          <Button kind="secondary" icon="sparkles" title={tr('out.estimate')} loading={busy} disabled={what.trim().length < 2 || busy} onPress={estimate} />
        ) : (
          <Txt variant="small">{tr('out.noKey')}</Txt>
        )}
        {error ? <Banner kind="error" text={error} /> : null}
        {nutrition ? (
          <Card style={{ gap: 4 }}>
            <Txt variant="small">{tr('out.aiSays', { kcal: nutrition.kcal, protein: nutrition.protein })}</Txt>
            {roast ? (
              <Txt style={{ fontStyle: 'italic', color: t.accDark }}>
                “{roast}”
              </Txt>
            ) : null}
          </Card>
        ) : null}
        <View style={{ gap: 4 }}>
          <Txt variant="small">{tr('out.kcal')}</Txt>
          <Input value={kcalText} onChangeText={setKcalText} keyboardType="number-pad" placeholder="750" />
        </View>
        <Button icon="checkmark" title={tr('out.save')} disabled={!what.trim()} onPress={save} />
        {existing ? (
          <Button
            kind="ghost"
            small
            icon="trash-outline"
            title={tr('out.delete')}
            onPress={() => {
              removeLog(existing.id);
              back();
            }}
            style={{ alignSelf: 'flex-start' }}
          />
        ) : null}
      </View>
    </Screen>
  );
}

export default withSection('stats', EatOutScreen);
