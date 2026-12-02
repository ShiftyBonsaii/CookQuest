import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Banner, Button, Card, Chip, Icon, Input, Option, Screen, Segmented, Stepper, TopBar, Txt } from '../components/ui';
import { importHealth } from '../components/HealthSync';
import { errorText } from '../lib/ai/errors';
import { HEALTH_SUPPORTED, connectHealth } from '../lib/health';
import { readOwnGoal } from '../lib/ai/food';
import { GOAL_TYPES, SPORTS, dailyTargets, trains } from '../lib/goals';
import { useLang, useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { useTheme, withSection } from '../lib/theme';
import type { Body, Goal, Strictness } from '../lib/types';

function HealthCard() {
  const t = useTheme();
  const tr = useT();
  const { prefs, updatePrefs, importLogs, profile } = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!HEALTH_SUPPORTED) return <Txt variant="small">{tr('health.androidOnly')}</Txt>;

  async function connect() {
    setBusy(true);
    setMsg(null);
    try {
      const s = await connectHealth();
      if (s === 'ready') {
        updatePrefs({ healthConnect: true });
        const n = await importHealth(importLogs, profile.body.weightKg);
        setMsg(tr('health.imported', { n }));
      } else if (s === 'not-installed' || s === 'update-needed') {
        setMsg(tr('health.install'));
        Linking.openURL('market://details?id=com.google.android.apps.healthdata').catch(() => {});
      } else {
        setMsg(tr('health.denied'));
      }
    } catch (e) {
      setMsg(tr('health.failed', { error: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="heart-circle-outline" size={26} color={t.accInk} />
        <View style={{ flex: 1 }}>
          <Txt variant="label">Health Connect</Txt>
          <Txt variant="small">{prefs.healthConnect ? tr('health.on') : tr('health.text')}</Txt>
        </View>
      </View>
      {prefs.healthConnect ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button small kind="secondary" icon="refresh" title={tr('health.syncNow')} loading={busy} onPress={connect} style={{ flex: 1 }} />
          <Button small kind="ghost" title={tr('health.disconnect')} onPress={() => updatePrefs({ healthConnect: false })} />
        </View>
      ) : (
        <Button small icon="link-outline" title={tr('health.connect')} loading={busy} onPress={connect} />
      )}
      {msg ? <Txt variant="small">{msg}</Txt> : null}
    </Card>
  );
}

function NumField({ label, value, onChange, unit }: { label: string; value: number | null; onChange: (n: number | null) => void; unit: string }) {
  const [text, setText] = useState(value != null ? String(value) : '');
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Txt variant="small">{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Input
          value={text}
          onChangeText={(s) => {
            setText(s);
            const n = Number(s.replace(',', '.'));
            onChange(s.trim() && isFinite(n) && n > 0 ? n : null);
          }}
          keyboardType="decimal-pad"
          style={{ flex: 1 }}
        />
        <Txt variant="small">{unit}</Txt>
      </View>
    </View>
  );
}

function GoalScreen() {
  const t = useTheme();
  const tr = useT();
  const lang = useLang();
  const { profile, updateProfile } = useStore();
  const goal = profile.goal;
  const body = profile.body;
  const [ownText, setOwnText] = useState(goal.ownText);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setGoal = (patch: Partial<Goal>) => updateProfile({ goal: { ...profile.goal, ...patch } });
  const setBody = (patch: Partial<Body>) => updateProfile({ body: { ...profile.body, ...patch } });
  const targets = dailyTargets(profile);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/me'));

  async function askAI() {
    setReading(true);
    setError(null);
    try {
      const r = await readOwnGoal(ownText, body, profile.ai, lang === 'cs' ? 'Czech' : 'English');
      setGoal({ ownText: ownText.trim(), ownReading: r });
    } catch (e) {
      setError(errorText(e, tr));
    } finally {
      setReading(false);
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr('goal.title')} onBack={back} />
      <View style={{ gap: 10 }}>
        <Txt variant="h2">{tr('goal.what')}</Txt>
        {GOAL_TYPES.map((g) => (
          <Option key={g} title={tr(`goal.${g}`)} text={tr(`goal.${g}.text`)} on={goal.type === g} onPress={() => setGoal({ type: g })} />
        ))}
        {goal.type === 'own' ? (
          <Card style={{ gap: 10 }}>
            <Txt variant="label">{tr('goal.ownLabel')}</Txt>
            <Input value={ownText} onChangeText={setOwnText} onBlur={() => setGoal({ ownText: ownText.trim() })} placeholder={tr('goal.ownPh')} multiline />
            <Button small icon="sparkles" title={goal.ownReading ? tr('goal.ownAgain') : tr('goal.ownAsk')} loading={reading} disabled={ownText.trim().length < 5 || reading} onPress={askAI} />
            {error ? <Banner kind="error" text={error} /> : null}
            {goal.ownReading ? (
              <View style={{ backgroundColor: t.surf, borderRadius: 12, padding: 12, gap: 4 }}>
                <Txt variant="label">{tr('goal.ownReads')}</Txt>
                <Txt variant="small" style={{ color: t.ink }}>
                  {goal.ownReading.summary}
                </Txt>
                <Txt variant="small">
                  {tr('goal.ownNumbers', {
                    kcal: (goal.ownReading.kcalDelta > 0 ? '+' : '') + goal.ownReading.kcalDelta,
                    protein: goal.ownReading.proteinPerKg,
                  })}
                </Txt>
              </View>
            ) : null}
          </Card>
        ) : null}

        <Txt variant="h2" style={{ marginTop: 10 }}>
          {tr('goal.strict')}
        </Txt>
        {(['strict', 'balanced', 'relaxed'] as Strictness[]).map((k) => (
          <Option key={k} title={tr(`goal.strict.${k}`)} text={tr(`goal.strict.${k}.text`)} on={goal.strict === k} onPress={() => setGoal({ strict: k })} />
        ))}

        {goal.type !== 'lose' ? (
          <>
            <Txt variant="h2" style={{ marginTop: 10 }}>
              {tr('goal.howTrain')}
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {SPORTS.map((s) => (
                <Chip
                  key={s}
                  label={tr(`sport.${s}`)}
                  active={goal.training.includes(s)}
                  onPress={() => setGoal({ training: goal.training.includes(s) ? goal.training.filter((x) => x !== s) : [...goal.training, s] })}
                />
              ))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <Txt variant="label" style={{ flex: 1 }}>
                {tr('goal.days')}
              </Txt>
              <Stepper value={goal.daysPerWeek} min={0} max={7} onChange={(n) => setGoal({ daysPerWeek: n })} />
            </View>
          </>
        ) : null}

        <Txt variant="h2" style={{ marginTop: 10 }}>
          {tr('goal.body')}
        </Txt>
        <Segmented
          options={[
            { label: tr('goal.male'), value: 'male' },
            { label: tr('goal.female'), value: 'female' },
            { label: tr('goal.ratherNot'), value: '' },
          ]}
          value={body.sex}
          onChange={(v) => setBody({ sex: v as Body['sex'] })}
        />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <NumField label={tr('goal.age')} value={body.age} onChange={(n) => setBody({ age: n })} unit={tr('goal.years')} />
          <NumField label={tr('goal.height')} value={body.heightCm} onChange={(n) => setBody({ heightCm: n })} unit="cm" />
          <NumField label={tr('goal.weight')} value={body.weightKg} onChange={(n) => setBody({ weightKg: n })} unit="kg" />
        </View>

        <Card style={{ gap: 10, marginTop: 10 }}>
          <Txt variant="label">{tr('goal.targets')}</Txt>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {targets.training && trains(goal) ? (
              <View style={{ flex: 1, backgroundColor: t.surf, borderRadius: 12, padding: 12 }}>
                <Txt variant="small">{tr('goal.trainingDay')}</Txt>
                <Txt style={{ fontFamily: t.font.heavy, fontSize: 18 }}>{targets.training.kcal.toLocaleString()} kcal</Txt>
                <Txt variant="small">{tr('goal.protein', { n: targets.training.protein })}</Txt>
              </View>
            ) : null}
            <View style={{ flex: 1, backgroundColor: t.surf, borderRadius: 12, padding: 12 }}>
              <Txt variant="small">{targets.training ? tr('goal.restDay') : tr('goal.everyDay')}</Txt>
              <Txt style={{ fontFamily: t.font.heavy, fontSize: 18 }}>{targets.rest.kcal.toLocaleString()} kcal</Txt>
              <Txt variant="small">{tr('goal.protein', { n: targets.rest.protein })}</Txt>
            </View>
          </View>
          <Txt variant="small">
            {targets.personal
              ? tr('goal.fromBody', { w: body.weightKg ?? 0, h: body.heightCm ?? 0 })
              : tr('goal.addBody')}{' '}
            {targets.training ? tr('goal.switches') : ''}
          </Txt>
        </Card>

        <Txt variant="h2" style={{ marginTop: 10 }}>
          {tr('goal.workouts')}
        </Txt>
        <Button kind="secondary" icon="barbell-outline" title={tr('workout.log')} onPress={() => router.push('/workout')} />
        <HealthCard />
        <Txt variant="small">{tr('goal.aiUses')}</Txt>
      </View>
    </Screen>
  );
}

export default withSection('me', GoalScreen);
