import { router, useScrollToTop } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameHeader, PhotoPanel, Quests } from '../../components/game';
import { Banner, Button, Card, Chip, Icon, IconButton, Input, Txt } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { useStore } from '../../lib/store';
import { useTheme, withSection } from '../../lib/theme';
import type { Recipe } from '../../lib/types';

/** The recipe to suggest at the top: one you haven't cooked lately, ideally with a photo. */
function pickNext(recipes: Recipe[], lastCooked: Map<string, number>): Recipe | undefined {
  if (!recipes.length) return undefined;
  const byStale = [...recipes].sort((a, b) => (lastCooked.get(a.id) ?? 0) - (lastCooked.get(b.id) ?? 0));
  return byStale.slice(0, 5).find((r) => r.imageUrl) ?? byStale[0];
}

function RecipesScreen() {
  const t = useTheme();
  const tr = useT();
  const insets = useSafeAreaInsets();
  const { recipes, profile, cooks } = useStore();
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('All');
  const [searching, setSearching] = useState(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef as Parameters<typeof useScrollToTop>[0]);
  const { width } = useWindowDimensions();
  const cols = width > 900 ? 4 : width > 600 ? 3 : 2;

  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    recipes.forEach((r) => r.tags.forEach((tg) => counts.set(tg, (counts.get(tg) ?? 0) + 1)));
    return ['All', ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)];
  }, [recipes]);

  const next = useMemo(() => {
    const last = new Map<string, number>();
    cooks.forEach((c) => !c.deleted && last.set(c.recipeId, Math.max(last.get(c.recipeId) ?? 0, c.cookedAt)));
    return pickNext(recipes, last);
  }, [recipes, cooks]);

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
  const addBtn = (
    <IconButton name="add" label={tr('recipes.addRecipe')} onPress={() => router.push('/add')} style={{ backgroundColor: t.acc }} color={t.onAcc} />
  );
  const heroH = 450 + insets.top;
  const facts = next
    ? [tr('recipes.cookNext'), next.timeMinutes ? `${next.timeMinutes} ${tr('common.min')}` : null, next.nutrition?.protein ? tr('recipes.protein', { n: Math.round(next.nutrition.protein) }) : null]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          {next ? (
            <PhotoPanel recipe={next} height={heroH} radius={36} topInset={insets.top + 60} style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
              <View style={{ position: 'absolute', left: 20, right: 20, top: insets.top + 12 }}>
                <GameHeader onPhoto right={addBtn} />
              </View>
              <View style={{ padding: 20, paddingBottom: 22, gap: 12 }}>
                <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: t.r(14), paddingHorizontal: 12, paddingVertical: 4 }}>
                  <Text style={{ color: '#fff', fontFamily: t.font.semibold, fontSize: 12 }}>{facts}</Text>
                </View>
                <Text numberOfLines={3} style={{ color: '#fff', fontFamily: t.font.display, fontSize: 46, lineHeight: 50, textTransform: 'uppercase' }}>
                  {next.title}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={tr('recipe.startCooking')}
                    icon="play"
                    onPress={() => router.push({ pathname: '/cook/[id]', params: { id: next.id, servings: String(next.servings) } })}
                    style={{ flex: 1 }}
                  />
                  <IconButton
                    name="arrow-forward"
                    label={next.title}
                    onPress={() => router.push(`/recipe/${next.id}`)}
                    style={{ width: 52, height: 52, borderRadius: t.r(26), backgroundColor: 'transparent', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.55)' }}
                    color="#ffffff"
                  />
                </View>
              </View>
            </PhotoPanel>
          ) : (
            <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 20, gap: 16 }}>
              <GameHeader right={addBtn} />
              <Txt variant="h1">{tr(t.title('recipes'))}</Txt>
            </View>
          )}

          <View style={{ paddingHorizontal: 20, paddingTop: 18, gap: 14 }}>
            {noKey ? (
              <Banner
                text={tr('recipes.noKey')}
                action={<Button small kind="secondary" title={tr('recipes.setupAI')} icon="sparkles-outline" onPress={() => router.push('/settings')} style={{ alignSelf: 'flex-start' }} />}
              />
            ) : null}

            {recipes.length ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: 8 }}>
                  {tags.map((tg) => (
                    <Chip key={tg} label={tg === 'All' ? tr('recipes.all') : tg} active={tg === tag} onPress={() => setTag(tg)} />
                  ))}
                </ScrollView>
                <IconButton
                  name={searching ? 'close' : 'search'}
                  label={tr('recipes.search')}
                  onPress={() => {
                    if (searching) setQ('');
                    setSearching((x) => !x);
                  }}
                  style={{ width: 40, height: 40 }}
                />
              </View>
            ) : null}
            {searching ? <Input value={q} onChangeText={setQ} placeholder={tr('recipes.search')} autoFocus /> : null}

            {recipes.length === 0 ? (
              <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
                <Icon name="book-outline" size={40} color={t.mute} />
                <Txt variant="title" style={{ textAlign: 'center' }}>
                  {tr('recipes.emptyTitle')}
                </Txt>
                <Txt variant="mute" style={{ textAlign: 'center' }}>
                  {tr('recipes.emptyText')}
                </Txt>
                <Button title={tr('recipes.addFirst')} icon="add" onPress={() => router.push('/add')} style={{ marginTop: 6 }} />
              </Card>
            ) : shown.length === 0 ? (
              <Txt variant="mute" style={{ marginTop: 12, textAlign: 'center' }}>
                {tr('recipes.noMatch')}
              </Txt>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {shown.map((r) => (
                  <Pressable
                    key={r.id}
                    onPress={() => router.push(`/recipe/${r.id}`)}
                    accessibilityLabel={r.title}
                    style={({ pressed }) => ({ width: `${100 / cols - 3}%`, flexGrow: 1, maxWidth: `${100 / cols}%`, opacity: pressed ? 0.85 : 1 })}
                  >
                    <PhotoPanel recipe={r} height={210} radius={26}>
                      <View style={{ padding: 14, gap: 8 }}>
                        <Text numberOfLines={3} style={{ color: '#fff', fontFamily: t.font.display, fontSize: 22, lineHeight: 25, textTransform: 'uppercase' }}>
                          {r.title}
                        </Text>
                        {r.timeMinutes || r.tags[0] ? (
                          <View style={{ alignSelf: 'flex-start', backgroundColor: r.timeMinutes ? t.acc : t.acc2, borderRadius: t.r(12), paddingHorizontal: 10, paddingVertical: 3 }}>
                            <Text style={{ fontFamily: t.font.regular, fontSize: 12, color: r.timeMinutes ? t.onAcc : t.onAcc2 }}>
                              {r.timeMinutes ? `${r.timeMinutes} ${tr('common.min')}` : r.tags[0]}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </PhotoPanel>
                  </Pressable>
                ))}
              </View>
            )}

            {recipes.length ? <Quests /> : null}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export default withSection('recipes', RecipesScreen);
