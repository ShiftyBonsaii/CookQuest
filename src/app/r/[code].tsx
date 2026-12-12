import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { RecipeArt } from '../../components/game';
import { Banner, Button, Card, Screen, TopBar, Txt } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { scaleIngredient } from '../../lib/quantities';
import { draftFromShared } from '../../lib/share';
import { useStore } from '../../lib/store';
import { ShareSetupError } from '../../lib/sync';
import { useTheme, withSection } from '../../lib/theme';
import type { RecipeDraft } from '../../lib/types';

/** A recipe someone sent you with a link: look at it and save a copy. */
function SharedRecipe() {
  const t = useTheme();
  const tr = useT();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { fetchShared, saveRecipe, recipes } = useStore();
  const [draft, setDraft] = useState<(RecipeDraft & { from?: string }) | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  useEffect(() => {
    let live = true;
    fetchShared(String(code ?? ''))
      .then((raw) => {
        if (!live) return;
        const d = draftFromShared(raw);
        setDraft(d);
        setState(d ? 'ok' : 'missing');
      })
      .catch((e) => {
        if (!live) return;
        setErr(e instanceof ShareSetupError ? tr('share.needsSetup') : tr('share.loadFailed'));
        setState('error');
      });
    return () => {
      live = false;
    };
  }, [code, fetchShared, tr]);

  const already = draft ? recipes.find((r) => !r.deleted && r.title === draft.title) : undefined;
  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const { from: _f, ...d } = draft;
      const { id } = await saveRecipe(d);
      router.replace(`/recipe/${id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr('share.title')} onBack={back} />
      <View style={{ gap: 12 }}>
        {state === 'loading' ? <Txt variant="mute">{tr('share.loading')}</Txt> : null}
        {state === 'missing' ? <Banner kind="error" text={tr('share.missing')} /> : null}
        {state === 'error' ? <Banner kind="error" text={err} /> : null}
        {draft ? (
          <>
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <RecipeArt recipe={{ id: String(code), emoji: draft.emoji, imageUrl: draft.imageUrl }} height={160} />
              <View style={{ padding: 16, gap: 4 }}>
                <Txt variant="title">{draft.title}</Txt>
                <Txt variant="small">
                  {[
                    draft.from ? tr('share.from', { name: draft.from }) : '',
                    tr('share.servings', { n: draft.servings }),
                    draft.timeMinutes ? `${draft.timeMinutes} ${tr('common.min')}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Txt>
              </View>
            </Card>
            {already ? <Banner text={tr('share.already')} /> : null}
            <Button icon="download-outline" title={tr('share.save')} loading={saving} onPress={save} />
            {Platform.OS === 'web' ? (
              <Button kind="secondary" icon="phone-portrait-outline" title={tr('share.openApp')} onPress={() => Linking.openURL(`cookquest://r/${code}`)} />
            ) : null}
            <Card style={{ gap: 6 }}>
              <Txt variant="label">{tr('recipe.ingredients')}</Txt>
              {draft.ingredients.map((i, k) => (
                <View key={k} style={{ flexDirection: 'row', gap: 10 }}>
                  <Txt style={{ flex: 1 }}>{i.name}</Txt>
                  <Txt variant="mute" style={{ maxWidth: '45%', textAlign: 'right' }}>
                    {scaleIngredient(i, 1)}
                  </Txt>
                </View>
              ))}
            </Card>
            {draft.steps.length ? (
              <Card style={{ gap: 8 }}>
                <Txt variant="label">{tr('share.steps')}</Txt>
                {draft.steps.map((s, k) => (
                  <View key={k} style={{ flexDirection: 'row', gap: 10 }}>
                    <Txt style={{ fontFamily: t.font.bold, width: 22 }}>{k + 1}.</Txt>
                    <Txt style={{ flex: 1 }}>{s.text}</Txt>
                  </View>
                ))}
              </Card>
            ) : null}
          </>
        ) : null}
      </View>
    </Screen>
  );
}

export default withSection('recipes', SharedRecipe);
