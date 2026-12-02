import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Chip, Icon, Screen, Segmented, Stepper, TopBar, Txt } from '../components/ui';
import { SPORTS, addDays, workoutKcal } from '../lib/goals';
import { useT } from '../lib/i18n';
import { newId, useStore } from '../lib/store';
import { useTheme, withSection } from '../lib/theme';

type Effort = 'easy' | 'medium' | 'hard';

/** Log a workout by hand. The calories burned are estimated from type, time and effort. */
function WorkoutScreen() {
  const t = useTheme();
  const tr = useT();
  const { profile, logs, putLog, removeLog } = useStore();
  const [sport, setSport] = useState<string>(profile.goal.training[0] ?? 'gym');
  const [minutes, setMinutes] = useState(45);
  const [effort, setEffort] = useState<Effort>('medium');
  const [when, setWhen] = useState<'today' | 'yesterday'>('today');
  const kcal = workoutKcal(sport, minutes, effort, profile.body.weightKg);
  const recent = logs.filter((l) => l.type === 'workout').sort((a, b) => b.at - a.at).slice(0, 8);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/stats'));

  const save = () => {
    const now = Date.now();
    putLog({
      id: newId(),
      updatedAt: now,
      at: when === 'today' ? now : addDays(now, -1),
      type: 'workout',
      sport,
      minutes,
      effort,
      kcalBurned: kcal,
    });
    back();
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr('workout.log')} onBack={back} />
      <View style={{ gap: 12 }}>
        <Txt variant="label">{tr('workout.what')}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {SPORTS.map((s) => (
            <Chip key={s} label={tr(`sport.${s}`)} active={sport === s} onPress={() => setSport(s)} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt variant="label" style={{ flex: 1 }}>
            {tr('workout.minutes')}
          </Txt>
          <Stepper value={minutes} min={5} max={600} onChange={setMinutes} />
        </View>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {[20, 30, 45, 60, 90].map((m) => (
            <Chip key={m} small label={`${m} ${tr('common.min')}`} active={minutes === m} onPress={() => setMinutes(m)} />
          ))}
        </View>
        <Txt variant="label">{tr('workout.effort')}</Txt>
        <Segmented
          options={[
            { label: tr('workout.easy'), value: 'easy' as Effort },
            { label: tr('workout.medium'), value: 'medium' as Effort },
            { label: tr('workout.hard'), value: 'hard' as Effort },
          ]}
          value={effort}
          onChange={setEffort}
        />
        <Segmented
          options={[
            { label: tr('workout.today'), value: 'today' as const },
            { label: tr('workout.yesterday'), value: 'yesterday' as const },
          ]}
          value={when}
          onChange={setWhen}
        />
        <Card style={{ alignItems: 'center', gap: 2 }}>
          <Txt variant="h2" style={{ color: t.accInk }}>
            ≈ {kcal} kcal
          </Txt>
          <Txt variant="small" style={{ textAlign: 'center' }}>
            {profile.body.weightKg ? tr('workout.estimate') : tr('workout.estimateNoWeight')}
          </Txt>
        </Card>
        <Button icon="checkmark" title={tr('workout.save')} onPress={save} />

        {recent.length ? (
          <View style={{ gap: 6, marginTop: 10 }}>
            <Txt variant="h2">{tr('workout.recent')}</Txt>
            {recent.map((w) => (
              <View key={w.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1.5, borderBottomColor: t.line }}>
                <Icon name="barbell-outline" size={18} color={t.mute} />
                <View style={{ flex: 1 }}>
                  <Txt variant="label">
                    {tr(`sport.${w.sport ?? 'other'}` as 'sport.other')} · {w.minutes} {tr('common.min')}
                  </Txt>
                  <Txt variant="small">
                    {new Date(w.at).toLocaleDateString()} · ≈ {w.kcalBurned} kcal
                  </Txt>
                </View>
                <Pressable onPress={() => removeLog(w.id)} hitSlop={8} accessibilityLabel={tr('stash.remove')}>
                  <Icon name="close" size={18} color={t.mute} />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

export default withSection('stats', WorkoutScreen);
