import React from 'react';
import { View } from 'react-native';
import { Card, Screen, Txt } from '../../components/ui';
import { startOfWeek } from '../../lib/game';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';

export default function StatsScreen() {
  const t = useTheme();
  const { cooks } = useStore();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todays = cooks.filter((c) => c.cookedAt >= today.getTime() && c.portionsEaten > 0);
  const kcalToday = todays.reduce((s, c) => s + (c.kcalPerServing ?? 0) * c.portionsEaten, 0);
  const week = cooks.filter((c) => c.cookedAt >= startOfWeek()).length;
  return (
    <Screen>
      <Txt variant="h1" style={{ marginBottom: 12 }}>
        Stats
      </Txt>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <Txt variant="h2" style={{ color: t.acc }}>
            {Math.round(kcalToday)}
          </Txt>
          <Txt variant="small">kcal from cooking today</Txt>
        </Card>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <Txt variant="h2" style={{ color: t.acc }}>
            {week}
          </Txt>
          <Txt variant="small">meals cooked this week</Txt>
        </Card>
      </View>
      {todays.length ? (
        <View style={{ gap: 8, marginBottom: 14 }}>
          <Txt variant="h2">Today</Txt>
          {todays.map((c) => (
            <Card key={c.id}>
              <Txt variant="label">{c.recipeTitle}</Txt>
              <Txt variant="small">
                {c.portionsEaten} {c.portionsEaten === 1 ? 'portion' : 'portions'}
                {c.kcalPerServing ? ` · ${Math.round(c.kcalPerServing * c.portionsEaten)} kcal` : ''}
              </Txt>
            </Card>
          ))}
        </View>
      ) : null}
      <Card style={{ gap: 8, alignItems: 'center', paddingVertical: 26 }}>
        <Txt style={{ fontSize: 44 }}>📊</Txt>
        <Txt variant="title">Full stats are on the way</Txt>
        <Txt variant="mute" style={{ textAlign: 'center' }}>
          Daily calories and macros against your goal, the eating-out log and your monthly recap come in a later update. Meals you cook are already being counted.
        </Txt>
      </Card>
    </Screen>
  );
}
