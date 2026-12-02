import React from 'react';
import { View } from 'react-native';
import { Card, Screen, Txt } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { useStore } from '../../lib/store';

export default function StashScreen() {
  const { cooks } = useStore();
  const tr = useT();
  const leftovers = cooks
    .filter((c) => c.servingsMade - c.portionsEaten > 0 && Date.now() - c.cookedAt < 4 * 86400000)
    .slice(0, 5);
  return (
    <Screen>
      <Txt variant="h1" style={{ marginBottom: 12 }}>
        {tr('stash.title')}
      </Txt>
      <Card style={{ gap: 8, alignItems: 'center', paddingVertical: 26 }}>
        <Txt style={{ fontSize: 44 }}>🧺</Txt>
        <Txt variant="title">{tr('stash.soonTitle')}</Txt>
        <Txt variant="mute" style={{ textAlign: 'center' }}>
          {tr('stash.soonText')}
        </Txt>
      </Card>
      {leftovers.length ? (
        <View style={{ marginTop: 18, gap: 8 }}>
          <Txt variant="h2">{tr('stash.recent')}</Txt>
          {leftovers.map((c) => (
            <Card key={c.id}>
              <Txt variant="label">{c.recipeTitle}</Txt>
              <Txt variant="small">
                {tr('stash.left', { n: c.servingsMade - c.portionsEaten, date: new Date(c.cookedAt).toLocaleDateString() })}
              </Txt>
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
