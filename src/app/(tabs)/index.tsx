import { router, useIsFocused, useScrollToTop } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameHeader, PhotoPanel } from '../../components/game';
import { UpdateBanner } from '../../components/UpdateBanner';
import { Banner, Button, Card, Chip, Icon, IconButton, Input, Txt } from '../../components/ui';
import { useLang, useT } from '../../lib/i18n';
import { dayId, mondayOf, parseDay, upcomingToday, weekDays } from '../../lib/plan';
import { cookNow, servingsOf } from '../../lib/stash';
import { useStore } from '../../lib/store';
import { useTheme, withSection } from '../../lib/theme';
import type { Recipe } from '../../lib/types';

/** The recipe to suggest at the top: one you haven't cooked lately, ideally with a photo. */
function pickNext(recipes: Recipe[], lastCooked: Map<string, number>): Recipe | undefined {
  if (!recipes.length) return undefined;
  const byStale = [...recipes].sort((a, b) => (lastCooked.get(a.id) ?? 0) - (lastCooked.get(b.id) ?? 0));
  return byStale.slice(0, 5).find((r) => r.imageUrl) ?? byStale[0];
}

/** The "What can I cook now?" chip. */
const NOW = '__now';

function RecipesScreen() {
  const t = useTheme();
  const tr = useT();
  const insets = useSafeAreaInsets();
  const { recipes, profile, cooks, plans, getRecipe, stash } = useStore();
  const lang = useLang();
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
    return ['All', NOW, ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k)];
  }, [recipes]);

  const suggested = useMemo(() => {
    const last = new Map<string, number>();
    cooks.forEach((c) => !c.deleted && last.set(c.recipeId, Math.max(last.get(c.recipeId) ?? 0, c.cookedAt)));
    return pickNext(recipes, last);
  }, [recipes, cooks]);
  // Today's planned meal wins over the suggestion.
  const plannedToday = useMemo(() => upcomingToday(plans), [plans]);
  const plannedRecipe = plannedToday?.recipeId ? getRecipe(plannedToday.recipeId) : undefined;
  const next = plannedRecipe ?? suggested;
  const week = useMemo(() => weekDays(mondayOf(new Date())), []);
  const today = dayId(new Date());

  // "What can I cook now?": what you have most of first.
  const nowInfo = useMemo(() => (tag === NOW ? new Map(cookNow(recipes, stash).map((x) => [x.recipe.id, x])) : null), [tag, recipes, stash]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = nowInfo ? [...nowInfo.values()].map((x) => x.recipe) : recipes;
    return list.filter((r) => {
      if (tag !== 'All' && tag !== NOW && !r.tags.includes(tag)) return false;
      if (!needle) return true;
      return (
        r.title.toLowerCase().includes(needle) ||
        r.tags.some((x) => x.toLowerCase().includes(needle)) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(needle))
      );
    });
  }, [recipes, q, tag, nowInfo]);

  const noKey = profile.ai.provider === 'gemini' ? !profile.ai.geminiKey : !profile.ai.claudeKey;
  const addBtn = (
    <IconButton name="add" label={tr('recipes.addRecipe')} onPress={() => router.push('/add')} style={{ backgroundColor: t.acc }} color={t.onAcc} />
  );
  const heroH = 450 + insets.top;
  const focused = useIsFocused();
  const facts = next
    ? [plannedRecipe ? tr('plan.planned') : tr('recipes.cookNext'), next.timeMinutes ? `${next.timeMinutes} ${tr('common.min')}` : null, next.nutrition?.protein ? tr('recipes.protein', { n: Math.round(next.nutrition.protein) }) : null]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          {next && focused ? <StatusBar style="light" /> : null}
          {next ? (
            <PhotoPanel recipe={next} height={heroH} radius={36} topInset={insets.top + 60} style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
              <View style={{ position: 'absolute', left: 20, right: 20, top: insets.top + 12 }}>
                <GameHeader onPhoto right={addBtn} />
              </View>
              <View style={{ padding: 20, paddingBottom: 22, gap: 12 }}>
                <View style={{ alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: t.r(14), paddingHorizontal: 12, paddingVertical: 4 }}>
                  <Text style={{ color: '#fff', fontFamily: t.font.semibold, fontSize: 12 }}>{facts}</Text>
                </View>
                <Text numberOfLines={3} style={{ color: '#fff', fontFamily: t.font.display, fontSize: 46, lineHeight: 50, textTransform: 'uppercase' }}>
                  {next.title}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button
                    title={tr('recipe.startCooking')}
                    icon="play"
                    onPress={() => router.push({ pathname: '/cook/[id]', params: { id: next.id, servings: String(plannedRecipe && plannedToday ? plannedToday.servings : servingsOf(next)) } })}
                    style={{ flex: 1 }}
                  />
                  <IconButton
                    name="arrow-forward"
                    label={next.title}
                    onPress={() => router.push(`/recipe/${next.id}`)}
                    style={{ width: 52, height: 52, borderRadius: t.r(26), backgroundColor: 'rgba(0,0,0,0.4)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.55)' }}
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
            {recipes.length ? (
              <Pressable onPress={() => router.push('/plan')} accessibilityLabel={tr('plan.open')} style={{ backgroundColor: t.card, borderRadius: t.r(24), padding: 14, gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Txt variant="label" style={{ flex: 1 }}>
                    {tr('plan.strip')}
                  </Txt>
                  <Txt variant="small" style={{ color: t.accInk, fontFamily: t.font.semibold }}>
                    {tr('plan.open')}
                  </Txt>
                  <Icon name="chevron-forward" size={14} color={t.accInk} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  {week.map((d) => {
                    const date = parseDay(d);
                    const isToday = d === today;
                    const count = plans.filter((p) => p.day === d).length;
                    return (
                      <Pressable key={d} onPress={() => router.push({ pathname: '/plan', params: { day: d } })} style={{ alignItems: 'center', gap: 4, flex: 1 }}>
                        <Text style={{ fontFamily: t.font.regular, fontSize: 11, color: t.mute, textTransform: 'capitalize' }}>
                          {date.toLocaleDateString(lang === 'cs' ? 'cs-CZ' : 'en-GB', { weekday: 'short' }).replace('.', '')}
                        </Text>
                        <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? t.acc : count ? t.acc2 : t.surf }}>
                          <Text style={{ fontFamily: t.font.semibold, fontSize: 13, color: isToday ? t.onAcc : count ? t.onAcc2 : t.ink }}>{date.getDate()}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 2, height: 5 }}>
                          {Array.from({ length: Math.min(3, count) }, (_, i) => (
                            <View key={i} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: t.ink }} />
                          ))}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </Pressable>
            ) : null}
            <UpdateBanner />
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
                    <Chip key={tg} label={tg === 'All' ? tr('recipes.all') : tg === NOW ? tr('recipes.cookNow') : tg} active={tg === tag} onPress={() => setTag(tg)} />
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
                        {nowInfo?.get(r.id) ? (
                          <View style={{ alignSelf: 'flex-start', backgroundColor: nowInfo.get(r.id)!.missing ? 'rgba(0,0,0,0.55)' : t.acc, borderRadius: t.r(12), paddingHorizontal: 10, paddingVertical: 3 }}>
                            <Text style={{ fontFamily: t.font.regular, fontSize: 12, color: nowInfo.get(r.id)!.missing ? '#fff' : t.onAcc }}>
                              {[
                                nowInfo.get(r.id)!.missing ? tr('recipes.missing', { n: nowInfo.get(r.id)!.missing }) : tr('recipes.haveAll'),
                                nowInfo.get(r.id)!.soon ? tr('recipes.usesUp') : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </Text>
                          </View>
                        ) : r.timeMinutes || r.tags[0] ? (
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

          </View>
        </View>
      </ScrollView>
    </View>
  );
}

export default withSection('recipes', RecipesScreen);
