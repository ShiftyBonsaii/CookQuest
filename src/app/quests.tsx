import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { QuestCard, useQuests } from '../components/game';
import { Screen, TopBar, Txt } from '../components/ui';
import type { QuestPeriod } from '../lib/game';
import { useT, type TKey } from '../lib/i18n';
import { withSection } from '../lib/theme';

const PERIODS: QuestPeriod[] = ['daily', 'weekly', 'monthly'];

/** Daily, weekly and monthly quests. Rewards are paid out automatically. */
function QuestsScreen() {
  const tr = useT();
  const quests = useQuests();
  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr('quests.title')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/me'))} />
      <View style={{ gap: 18 }}>
        <Txt variant="small">{tr('quests.intro')}</Txt>
        {PERIODS.map((period) => (
          <View key={period} style={{ gap: 8 }}>
            <Txt variant="h2">{tr(`quests.${period}` as TKey)}</Txt>
            {quests
              .filter((q) => q.period === period)
              .sort((a, b) => Number(a.done) - Number(b.done))
              .map((q) => (
                <QuestCard key={q.id} q={q} />
              ))}
          </View>
        ))}
      </View>
    </Screen>
  );
}

export default withSection('me', QuestsScreen);
