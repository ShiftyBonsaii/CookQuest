import React from 'react';
import { View } from 'react-native';
import { Card, Screen, Txt } from '../../components/ui';
import { useStore } from '../../lib/store';

export default function StashScreen() {
  const { cooks } = useStore();
  const leftovers = cooks
    .filter((c) => c.servingsMade - c.portionsEaten > 0 && Date.now() - c.cookedAt < 4 * 86400000)
    .slice(0, 5);
  return (
    <Screen>
      <Txt variant="h1" style={{ marginBottom: 12 }}>
        Stash
      </Txt>
      <Card style={{ gap: 8, alignItems: 'center', paddingVertical: 26 }}>
        <Txt style={{ fontSize: 44 }}>🧺</Txt>
        <Txt variant="title">Coming in the next update</Txt>
        <Txt variant="mute" style={{ textAlign: 'center' }}>
          Your shopping list (To grab), what's in your kitchen (In stash), leftovers, saved products and barcode scanning will live here.
        </Txt>
      </Card>
      {leftovers.length ? (
        <View style={{ marginTop: 18, gap: 8 }}>
          <Txt variant="h2">Recently cooked</Txt>
          {leftovers.map((c) => (
            <Card key={c.id}>
              <Txt variant="label">{c.recipeTitle}</Txt>
              <Txt variant="small">
                {c.servingsMade - c.portionsEaten} portions left · cooked {new Date(c.cookedAt).toLocaleDateString()}
              </Txt>
            </Card>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
