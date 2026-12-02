import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Field, Input, Screen, TopBar, Txt } from '../components/ui';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import type { AboutMe } from '../lib/types';
import { withSection } from '../lib/theme';

/** What the AI should know about you (diet, allergies, dislikes, kitchen). */
function AboutScreen() {
  const tr = useT();
  const { profile, updateProfile } = useStore();
  const [about, setAbout] = useState<AboutMe>(profile.about);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/me'));
  const set = (k: keyof AboutMe) => (v: string) => setAbout((a) => ({ ...a, [k]: v }));

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr('about.title')} onBack={back} />
      <View style={{ gap: 14 }}>
        <Txt variant="mute">{tr('about.intro')}</Txt>
        <Field label={tr('about.diet')}>
          <Input value={about.diet} onChangeText={set('diet')} placeholder={tr('about.dietPh')} />
        </Field>
        <Field label={tr('about.allergies')}>
          <Input value={about.allergies} onChangeText={set('allergies')} placeholder={tr('about.allergiesPh')} />
        </Field>
        <Field label={tr('about.dislikes')}>
          <Input value={about.dislikes} onChangeText={set('dislikes')} placeholder={tr('about.dislikesPh')} />
        </Field>
        <Field label={tr('about.kitchen')}>
          <Input value={about.kitchen} onChangeText={set('kitchen')} placeholder={tr('about.kitchenPh')} />
        </Field>
        <Button
          icon="checkmark"
          title={tr('common.save')}
          onPress={() => {
            updateProfile({
              about: { diet: about.diet.trim(), allergies: about.allergies.trim(), dislikes: about.dislikes.trim(), kitchen: about.kitchen.trim() },
            });
            back();
          }}
        />
      </View>
    </Screen>
  );
}

export default withSection('me', AboutScreen);
