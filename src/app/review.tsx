import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { RecipeArt } from "../components/game";
import {
  Banner,
  Button,
  Card,
  Chip,
  Field,
  Icon,
  IconButton,
  Input,
  Screen,
  Stepper,
  TopBar,
  Txt,
} from "../components/ui";
import {
  STANDARD_TAGS,
  UNIT_CHOICES,
  formatAmount,
  parseAmount,
} from "../lib/quantities";
import { useLang, useT } from "../lib/i18n";
import { useStore } from "../lib/store";
import { useTheme, withSection } from "../lib/theme";
import type { RecipeDraft } from "../lib/types";

interface IngRow {
  key: string;
  amount: string;
  unit: string;
  name: string;
  note: string;
  aisle?: string;
  origIndex: number | null;
}
interface StepRow {
  key: string;
  text: string;
  minutes: string;
  ingredients: number[];
}

let k = 0;
const key = () => String(++k);

function Review() {
  const t = useTheme();
  const tr = useT();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { draft, setDraft, getRecipe, saveRecipe, recipes } = useStore();
  const existing = id ? getRecipe(id) : undefined;
  const source: RecipeDraft | null = existing ?? draft;

  const [title, setTitle] = useState(source?.title ?? "");
  const emoji = source?.emoji ?? "";
  const [servings, setServings] = useState(source?.servings ?? 2);
  const [time, setTime] = useState(
    source?.timeMinutes ? String(source.timeMinutes) : "",
  );
  const [unitRow, setUnitRow] = useState<string | null>(null);
  const lang = useLang();
  const [tags, setTags] = useState<string[]>(source?.tags ?? []);
  const [newTag, setNewTag] = useState("");
  const [showAllTags, setShowAllTags] = useState(false);
  // Tags to pick from: the ones on your other recipes, then a standard set.
  const tagIdeas = useMemo(() => {
    const counts = new Map<string, number>();
    recipes.forEach((r) =>
      r.tags.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1)),
    );
    const mine = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k);
    const all = [...mine, ...STANDARD_TAGS[lang]];
    const seen = new Set(tags.map((x) => x.toLowerCase()));
    return all.filter((x) => {
      const k = x.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [recipes, tags, lang]);
  const toggleTag = (x: string) =>
    setTags((list) =>
      list.includes(x)
        ? list.filter((y) => y !== x)
        : [...list, x].slice(0, 10),
    );
  const addOwnTag = () => {
    const x = newTag.trim();
    if (x && !tags.some((y) => y.toLowerCase() === x.toLowerCase()))
      setTags((list) => [...list, x].slice(0, 10));
    setNewTag("");
  };
  const [ings, setIngs] = useState<IngRow[]>(
    (source?.ingredients ?? []).map((i, n) => ({
      key: key(),
      amount:
        i.amount != null ? formatAmount(i.amount, "x") || String(i.amount) : "",
      unit: i.unit,
      name: i.name,
      note: i.note ?? "",
      aisle: i.aisle,
      origIndex: n,
    })),
  );
  const [steps, setSteps] = useState<StepRow[]>(
    (source?.steps ?? []).map((s) => ({
      key: key(),
      text: s.text,
      minutes: s.minutes ? String(s.minutes) : "",
      ingredients: s.ingredients ?? [],
    })),
  );
  const [kcal, setKcal] = useState(
    source?.nutrition ? String(source.nutrition.kcal) : "",
  );
  const [protein, setProtein] = useState(
    source?.nutrition ? String(source.nutrition.protein) : "",
  );
  const [carbs, setCarbs] = useState(
    source?.nutrition ? String(source.nutrition.carbs) : "",
  );
  const [fat, setFat] = useState(
    source?.nutrition ? String(source.nutrition.fat) : "",
  );
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (!source) {
    return (
      <Screen edges={["top", "bottom"]}>
        <Txt variant="mute">{tr("review.nothing")}</Txt>
        <Button
          title={tr("common.back")}
          onPress={() => router.back()}
          style={{ marginTop: 12 }}
        />
      </Screen>
    );
  }

  const setIng = (i: number, patch: Partial<IngRow>) =>
    setIngs((xs) => xs.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const setStep = (i: number, patch: Partial<StepRow>) =>
    setSteps((xs) => xs.map((x, n) => (n === i ? { ...x, ...patch } : x)));

  async function onSave() {
    const cleanIngs = ings.filter((i) => i.name.trim());
    if (!title.trim()) return setProblem(tr("review.needName"));
    if (!cleanIngs.length && !steps.some((s) => s.text.trim()))
      return setProblem(tr("review.needContent"));
    // Map old ingredient positions to new ones, so step ticks stay right.
    const remap = new Map<number, number>();
    cleanIngs.forEach(
      (i, n) => i.origIndex != null && remap.set(i.origIndex, n),
    );
    const num = (s: string) => {
      const n = parseAmount(s);
      return n != null && n >= 0 ? n : null;
    };
    const d: RecipeDraft = {
      ...source!,
      title: title.trim(),
      emoji,
      servings,
      timeMinutes: num(time),
      tags,
      ingredients: cleanIngs.map((i) => ({
        name: i.name.trim(),
        amount: num(i.amount),
        unit: i.unit.trim(),
        note: i.note.trim(),
        aisle: i.aisle ?? "Other",
        // Keep the AI's swap ideas while the ingredient is the same thing.
        swaps:
          i.origIndex != null &&
          source!.ingredients[i.origIndex]?.name.trim().toLowerCase() ===
            i.name.trim().toLowerCase()
            ? source!.ingredients[i.origIndex].swaps
            : undefined,
      })),
      steps: steps
        .filter((s) => s.text.trim())
        .map((s) => ({
          text: s.text.trim(),
          minutes: num(s.minutes),
          ingredients: s.ingredients
            .map((x) => remap.get(x))
            .filter((x): x is number => x != null),
        })),
      nutrition:
        num(kcal) != null
          ? {
              kcal: num(kcal)!,
              protein: num(protein) ?? 0,
              carbs: num(carbs) ?? 0,
              fat: num(fat) ?? 0,
              fibre: source!.nutrition?.fibre ?? 0,
            }
          : null,
    };
    setSaving(true);
    const { id: newId, reward } = await saveRecipe(d, existing?.id);
    setDraft(null);
    setSaving(false);
    if (existing) router.back();
    else
      router.replace({
        pathname: "/recipe/[id]",
        params: {
          id: newId,
          ...(reward ? { reward: reward.lines.join("\n") } : {}),
        },
      });
  }

  return (
    <Screen
      edges={["top", "bottom"]}
      scroll={false}
      footer={
        <View
          style={{
            padding: 18,
            paddingTop: 10,
            borderTopWidth: 2,
            borderTopColor: t.line,
            backgroundColor: t.bg,
          }}
        >
          {problem ? <Banner kind="error" text={problem} /> : null}
          <Button
            title={
              existing ? tr("review.saveChanges") : tr("review.saveRecipe")
            }
            icon="checkmark"
            onPress={onSave}
            loading={saving}
          />
        </View>
      }
    >
      <TopBar
        title={existing ? tr("review.editTitle") : tr("review.checkTitle")}
        onBack={() => router.back()}
      />
      <View style={{ flex: 1 }}>
        <ScrollArea>
          {!existing && source.fromVideo ? (
            <View style={{ marginBottom: 12 }}>
              <Banner text={tr("review.fromVideo")} />
            </View>
          ) : null}
          {!existing ? (
            <Txt variant="mute" style={{ marginBottom: 14 }}>
              {source.stepsGenerated
                ? tr("review.introGenerated")
                : tr("review.intro")}
            </Txt>
          ) : null}
          <Card style={{ padding: 0, overflow: "hidden", marginBottom: 16 }}>
            <RecipeArt
              recipe={{
                id: existing?.id ?? title,
                emoji,
                imageUrl: source.imageUrl,
              }}
              height={120}
            />
          </Card>
          <Field label={tr("review.name")}>
            <Input
              value={title}
              onChangeText={setTitle}
              placeholder={tr("review.namePh")}
            />
          </Field>
          <View
            style={{ flexDirection: "row", gap: 16, alignItems: "flex-start" }}
          >
            <Field label={tr("review.servings")}>
              <Stepper value={servings} onChange={setServings} />
            </Field>
            <View style={{ flex: 1 }}>
              <Field label={tr("review.time")}>
                <Input
                  value={time}
                  onChangeText={setTime}
                  keyboardType="numeric"
                  placeholder="25"
                />
              </Field>
            </View>
          </View>
          <Field label={tr("review.tags")} hint={tr("review.tagsHint")}>
            <View style={{ gap: 10 }}>
              {tags.length ? (
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
                >
                  {tags.map((x) => (
                    <Chip
                      key={x}
                      small
                      active
                      label={`${x}  ×`}
                      onPress={() => toggleTag(x)}
                    />
                  ))}
                </View>
              ) : null}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {tagIdeas.slice(0, showAllTags ? 60 : 14).map((x) => (
                  <Chip
                    key={x}
                    small
                    label={`+ ${x}`}
                    onPress={() => toggleTag(x)}
                  />
                ))}
                {tagIdeas.length > 14 ? (
                  <Chip
                    small
                    label={
                      showAllTags
                        ? tr("review.tagsLess")
                        : tr("review.tagsMore")
                    }
                    onPress={() => setShowAllTags((v) => !v)}
                  />
                ) : null}
              </View>
              <View
                style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Input
                    value={newTag}
                    onChangeText={setNewTag}
                    placeholder={tr("review.ownTag")}
                    onSubmitEditing={addOwnTag}
                    returnKeyType="done"
                  />
                </View>
                <IconButton
                  name="add"
                  label={tr("review.ownTag")}
                  onPress={addOwnTag}
                />
              </View>
            </View>
          </Field>

          <Txt variant="h2" style={{ marginTop: 8, marginBottom: 10 }}>
            {tr("review.ingredients")}
          </Txt>
          {ings.map((i, n) => (
            <View key={i.key} style={{ marginBottom: 8, gap: 6 }}>
              <View
                style={{ flexDirection: "row", gap: 6, alignItems: "center" }}
              >
                <Input
                  value={i.amount}
                  onChangeText={(v) => setIng(n, { amount: v })}
                  placeholder="200"
                  style={{
                    width: 58,
                    paddingHorizontal: 6,
                    textAlign: "center",
                  }}
                  accessibilityLabel="Amount"
                />
                <Input
                  value={i.unit}
                  onChangeText={(v) => setIng(n, { unit: v })}
                  onFocus={() => setUnitRow(i.key)}
                  placeholder={lang === "cs" ? "ks" : "pcs"}
                  style={{
                    width: 86,
                    paddingHorizontal: 4,
                    textAlign: "center",
                  }}
                  autoCapitalize="none"
                  accessibilityLabel="Unit"
                />
                <Input
                  value={i.name}
                  onChangeText={(v) => setIng(n, { name: v })}
                  placeholder={tr("review.ingredientPh")}
                  style={{ flex: 1, minWidth: 0 }}
                  accessibilityLabel="Ingredient"
                />
                <Pressable
                  onPress={() => setIngs((xs) => xs.filter((_, m) => m !== n))}
                  hitSlop={8}
                  accessibilityLabel="Remove ingredient"
                >
                  <Icon name="close-circle" color={t.mute} />
                </Pressable>
              </View>
              {unitRow === i.key ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ gap: 6 }}
                >
                  {UNIT_CHOICES[lang].map((u) => (
                    <Chip
                      key={u}
                      small
                      label={u}
                      active={i.unit.trim() === u}
                      onPress={() => {
                        setIng(n, { unit: u });
                        setUnitRow(null);
                      }}
                    />
                  ))}
                </ScrollView>
              ) : null}
            </View>
          ))}
          <Button
            kind="ghost"
            small
            icon="add"
            title={tr("review.addIngredient")}
            onPress={() =>
              setIngs((xs) => [
                ...xs,
                {
                  key: key(),
                  amount: "",
                  unit: "",
                  name: "",
                  note: "",
                  origIndex: null,
                },
              ])
            }
            style={{ alignSelf: "flex-start" }}
          />

          <Txt variant="h2" style={{ marginTop: 18, marginBottom: 10 }}>
            {tr("review.steps")}
          </Txt>
          {steps.map((s, n) => (
            <View
              key={s.key}
              style={{
                flexDirection: "row",
                gap: 8,
                marginBottom: 10,
                alignItems: "flex-start",
              }}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: t.accSoft,
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: 10,
                }}
              >
                <Txt variant="label" style={{ color: t.accDark }}>
                  {n + 1}
                </Txt>
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Input
                  multiline
                  value={s.text}
                  onChangeText={(v) => setStep(n, { text: v })}
                  placeholder={tr("review.stepPh")}
                  style={{ minHeight: 64 }}
                />
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <Icon name="timer-outline" size={18} color={t.mute} />
                  <Input
                    value={s.minutes}
                    onChangeText={(v) => setStep(n, { minutes: v })}
                    keyboardType="numeric"
                    placeholder="–"
                    style={{
                      width: 60,
                      paddingVertical: 6,
                      textAlign: "center",
                    }}
                    accessibilityLabel="Timer minutes"
                  />
                  <Txt variant="small">{tr("review.minTimer")}</Txt>
                  <View style={{ flex: 1 }} />
                  {n > 0 ? (
                    <IconButton
                      name="arrow-up"
                      label="Move up"
                      onPress={() =>
                        setSteps((xs) => {
                          const c = [...xs];
                          [c[n - 1], c[n]] = [c[n], c[n - 1]];
                          return c;
                        })
                      }
                      style={{ width: 34, height: 34 }}
                    />
                  ) : null}
                  <IconButton
                    name="trash-outline"
                    label="Remove step"
                    onPress={() =>
                      setSteps((xs) => xs.filter((_, m) => m !== n))
                    }
                    style={{ width: 34, height: 34 }}
                  />
                </View>
              </View>
            </View>
          ))}
          <Button
            kind="ghost"
            small
            icon="add"
            title={tr("review.addStep")}
            onPress={() =>
              setSteps((xs) => [
                ...xs,
                { key: key(), text: "", minutes: "", ingredients: [] },
              ])
            }
            style={{ alignSelf: "flex-start" }}
          />

          <Txt variant="h2" style={{ marginTop: 18, marginBottom: 4 }}>
            {tr("review.perServing")}
          </Txt>
          <Txt variant="small" style={{ marginBottom: 10 }}>
            {tr("review.estimate")}
          </Txt>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {[
              ["kcal", kcal, setKcal],
              [tr("review.protein"), protein, setProtein],
              [tr("review.carbs"), carbs, setCarbs],
              [tr("review.fat"), fat, setFat],
            ].map(([label, v, set]) => (
              <View key={label as string} style={{ flex: 1, gap: 4 }}>
                <Input
                  value={v as string}
                  onChangeText={set as (s: string) => void}
                  keyboardType="numeric"
                  style={{ textAlign: "center", paddingHorizontal: 4 }}
                />
                <Txt variant="small" style={{ textAlign: "center" }}>
                  {label as string}
                </Txt>
              </View>
            ))}
          </View>
        </ScrollArea>
      </View>
    </Screen>
  );
}

function ScrollArea({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      contentContainerStyle={{ padding: 18, paddingTop: 4, paddingBottom: 30 }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export default withSection("recipes", Review);
