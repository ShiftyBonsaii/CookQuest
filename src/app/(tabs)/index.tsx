import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { GameHeader, Quests, RecipeArt } from '../../components/game';
import { Banner, Button, Card, Chip, Icon, Input, Screen, Txt } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { useTheme, withSection } from '../../lib/theme';

function RecipesScreen() {
  const t = useTheme();
  const tr = useT();
  const { recipes, profile } = useStore();
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('All');
  const { width } = useWindowDimensions();
  const cols = width > 900 ? 4 : width > 600 ? 3 : 2;

  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    recipes.forEach((r) => r.tags.forEach((tg) => counts.set(tg, (counts.get(tg) ?? 0) + 1)));
    return ['All', ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)];
  }, [recipes]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return recipes.filter((r) => {
      if (tag !== 'All' && !r.tags.includes(tag)) return false;
      if (!needle) return true;
      return (
        r.title.toLowerCase().includes(needle) ||
        r.tags.some((x) => x.toLowerCase().includes(needle)) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(needle))
      );
    });
  }, [recipes, q, tag]);

  const noKey = profile.ai.provider === 'gemini' ? !profile.ai.geminiKey : !profile.ai.claudeKey;

  return (
    <Screen
      scroll
      footer={
        recipes.length ? (
          <View style={{ position: 'absolute', right: 18, bottom: 18 }}>
            <Button title={tr('recipes.addRecipe')} icon="add" onPress={() => router.push('/add')} style={{ paddingHorizontal: 22 }} />
          </View>
        ) : null
      }
      style={{ paddingBottom: 110 }}
    >
      <GameHeader />
      <Txt variant="h1" style={{ marginTop: 8, marginBottom: 12 }}>
        {tr(t.title('recipes'))}
      </Txt>
      {noKey ? (
        <Banner
          text={tr('recipes.noKey')}
          action={<Button small kind="secondary" title={tr('recipes.setupAI')} icon="sparkles-outline" onPress={() => router.push('/settings')} />}
        />
      ) : null}
      <Quests />
      <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ position: 'absolute', left: 14, zIndex: 1 }}>
          <Icon name="search" size={20} color={t.mute} />
        </View>
        <Input value={q} onChangeText={setQ} placeholder={tr('recipes.search')} style={{ flex: 1, paddingLeft: 42 }} />
      </View>
      {tags.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, marginHorizontal: -18 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18, paddingBottom: 4 }}>
          {tags.map((tg) => (
            <Chip key={tg} label={tg === 'All' ? tr('recipes.all') : tg} active={tg === tag} onPress={() => setTag(tg)} />
          ))}
        </ScrollView>
      ) : null}

      {recipes.length === 0 ? (
        <Card style={{ marginTop: 18, alignItems: 'center', gap: 10, paddingVertical: 28 }}>
          <Txt style={{ fontSize: 44 }}>🍳</Txt>
          <Txt variant="title">{tr('recipes.emptyTitle')}</Txt>
          <Txt variant="mute" style={{ textAlign: 'center' }}>
            {tr('recipes.emptyText')}
          </Txt>
          <Button title={tr('recipes.addFirst')} icon="add" onPress={() => router.push('/add')} style={{ marginTop: 6 }} />
        </Card>
      ) : shown.length === 0 ? (
        <Txt variant="mute" style={{ marginTop: 24, textAlign: 'center' }}>
          {tr('recipes.noMatch')}
        </Txt>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
          {shown.map((r) => (
            <Pressable
              key={r.id}
              onPress={() => router.push(`/recipe/${r.id}`)}
              style={({ pressed }) => ({
                width: `${100 / cols - 3}%`,
                flexGrow: 1,
                maxWidth: `${100 / cols}%`,
                borderRadius: 18,
                borderWidth: 2,
                borderBottomWidth: 5,
                borderColor: t.line,
                backgroundColor: t.card,
                overflow: 'hidden',
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <RecipeArt recipe={r} height={110} plate={76} />
              <View style={{ padding: 12, gap: 2 }}>
                <Txt variant="label" numberOfLines={2}>
                  {r.title}
                </Txt>
                <Txt variant="small" numberOfLines={1}>
                  {[r.timeMinutes ? `${r.timeMinutes} min` : null, r.tags[0]].filter(Boolean).join(' · ')}
                </Txt>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

export default withSection('recipes', RecipesScreen);
