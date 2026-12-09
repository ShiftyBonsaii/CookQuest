import { router } from "expo-router";
import React, { useMemo, useState } from "react";
import { Image, Platform, Pressable, View } from "react-native";
import {
  Banner,
  Button,
  Card,
  Checkbox,
  Chip,
  Icon,
  IconButton,
  Input,
  Screen,
  Segmented,
  Txt,
} from "../../components/ui";
import { formatAmount } from "../../lib/quantities";
import { findFood, foodName, initFoods, showFoodName, suggestFoods } from "../../lib/foods";
import { useLang, useT, type T } from "../../lib/i18n";
import { newId, useStore } from "../../lib/store";
import {
  AISLES,
  amountText,
  eatByLeft,
  guessAisle,
  leftovers,
  mergeIntoStash,
  isHousehold,
  daysToUseBy,
  useByIn,
  isSpice,
  SPICE_USES,
  normAisle,
  normName,
  parseItemText,
  portionsLeft,
  stepFor,
} from "../../lib/stash";
import { useTheme, withSection } from "../../lib/theme";
import type { CookEntry, StashItem } from "../../lib/types";

type Tab = "grab" | "stash" | "products";
type List = "all" | "mine" | "family";

function eatByText(ms: number, tr: T): string {
  const days = ms / 86400000;
  if (ms < 0) return tr("cooked.past");
  if (days < 1)
    return tr("cooked.hours", { n: Math.max(1, Math.round(ms / 3600000)) });
  return tr("cooked.days", { n: Math.round(days) });
}

const EAT_OPTIONS = [
  { label: "½", value: 0.5 },
  { label: "1", value: 1 },
  { label: "1½", value: 1.5 },
];

function CookedCard({
  c,
  onReward,
}: {
  c: CookEntry;
  onReward: (text: string) => void;
}) {
  const t = useTheme();
  const tr = useT();
  const { updateCook, eatLeftover } = useStore();
  const now = Date.now();
  const left = portionsLeft(c);
  const ms = eatByLeft(c, now);
  const colour = ms < 0 ? "#d64545" : ms < 86400000 ? t.gold : t.good;
  const eat = (p: number) => {
    const r = eatLeftover(c.id, Math.min(p, left));
    const kcal = c.kcalPerServing
      ? Math.round(c.kcalPerServing * Math.min(p, left))
      : null;
    onReward(
      [
        kcal ? tr("cooked.ateKcal", { kcal }) : tr("cooked.ate"),
        `+${r.xp} XP`,
        r.coins ? `+${r.coins} ${tr("game.coins")}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
    );
  };
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        <Pressable onPress={() => router.push(`/recipe/${c.recipeId}`)}>
          {c.imageUrl ? (
            <Image
              source={{ uri: c.imageUrl }}
              style={{ width: 56, height: 56, borderRadius: 14 }}
              resizeMode="cover"
            />
          ) : (
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 14,
                backgroundColor: t.surf,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="restaurant-outline" size={24} color={t.mute} />
            </View>
          )}
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="label" numberOfLines={1}>
            {c.recipeTitle}
          </Txt>
          <Txt variant="small">
            {tr("cooked.left", {
              n: formatAmount(left, "") || String(left),
              date: new Date(c.cookedAt).toLocaleDateString(),
            })}
          </Txt>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Icon
              name={c.frozen ? "snow" : "time-outline"}
              size={14}
              color={c.frozen ? "#3b82c4" : colour}
            />
            <Txt
              variant="small"
              style={{
                color: c.frozen ? "#3b82c4" : colour,
                fontFamily: t.font.bold,
              }}
            >
              {c.frozen
                ? tr("cooked.frozen", { left: eatByText(ms, tr) })
                : eatByText(ms, tr)}
            </Txt>
          </View>
        </View>
        <Pressable
          onPress={() =>
            updateCook(
              c.id,
              c.frozen
                ? { frozen: false, thawedAt: Date.now() }
                : { frozen: true, frozenAt: Date.now(), thawedAt: null },
            )
          }
          accessibilityLabel={
            c.frozen ? tr("cooked.thaw") : tr("cooked.freeze")
          }
          style={{
            alignItems: "center",
            padding: 6,
            borderRadius: 12,
            backgroundColor: t.surf,
            minWidth: 58,
          }}
        >
          <Icon
            name={c.frozen ? "flame-outline" : "snow-outline"}
            size={18}
            color={t.ink}
          />
          <Txt variant="small" style={{ fontSize: 11 }}>
            {c.frozen ? tr("cooked.thaw") : tr("cooked.freeze")}
          </Txt>
        </Pressable>
      </View>
      {!c.frozen ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          <Txt
            variant="small"
            style={{ fontFamily: t.font.bold, marginRight: 2 }}
          >
            {tr("cooked.ateLabel")}
          </Txt>
          {EAT_OPTIONS.filter((o) => o.value < left).map((o) => (
            <Pressable
              key={o.value}
              onPress={() => eat(o.value)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 7,
                borderRadius: 10,
                backgroundColor: t.surf,
              }}
            >
              <Txt variant="label">{o.label}</Txt>
            </Pressable>
          ))}
          <Pressable
            onPress={() => eat(left)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 10,
              backgroundColor: t.accSoft,
            }}
          >
            <Txt variant="label" style={{ color: t.accDark }}>
              {tr("cooked.all")}
            </Txt>
          </Pressable>
          <View style={{ flex: 1 }} />
          <Pressable
            onPress={() => updateCook(c.id, { cleared: true })}
            hitSlop={6}
          >
            <Txt variant="small" style={{ textDecorationLine: "underline" }}>
              {tr("cooked.binned")}
            </Txt>
          </Pressable>
        </View>
      ) : null}
    </Card>
  );
}

function AddRow({
  placeholder,
  onAdd,
}: {
  placeholder: string;
  onAdd: (text: string) => void;
}) {
  const tr = useT();
  const t = useTheme();
  const lang = useLang();
  const [text, setText] = useState("");
  const submit = () => {
    if (!text.trim()) return;
    onAdd(text);
    setText("");
  };
  // Offer a general name from the food dictionary, so it matches recipes.
  // A typed name that's already a dictionary food (shown with a tick).
  const known = useMemo(() => {
    const p = parseItemText(text);
    initFoods(normName);
    const f = p.name.trim() ? findFood(p.name) : undefined;
    return f && normName(foodName(f, lang)) === normName(p.name) ? foodName(f, lang) : null;
  }, [text, lang]);
  const ideas = useMemo(() => {
    const p = parseItemText(text);
    initFoods(normName);
    const list = suggestFoods(p.name, lang).filter(
      (f) => normName(foodName(f, lang)) !== normName(p.name),
    );
    return list.map((f) => ({
      name: foodName(f, lang),
      full: [
        p.amount != null ? String(p.amount) : "",
        p.unit,
        foodName(f, lang),
      ]
        .filter(Boolean)
        .join(" "),
    }));
  }, [text, lang]);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Input
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            onSubmitEditing={submit}
            returnKeyType="done"
            style={{ width: "100%" }}
          />
        </View>
        <IconButton
          name="add"
          label={tr("stash.add")}
          onPress={submit}
          style={{
            width: 50,
            height: 50,
            borderRadius: 25,
            backgroundColor: t.acc,
            opacity: text.trim() ? 1 : 0.5,
          }}
          color={t.onAcc}
        />
      </View>
      {known ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Icon name="checkmark-circle" size={16} color={t.good} />
          <Txt variant="small">{tr("stash.known", { name: known })}</Txt>
        </View>
      ) : null}
      {ideas.length > 0 && !known ? (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
          }}
        >
          <Txt variant="small">{tr("stash.didYouMean")}</Txt>
          {ideas.map((x) => (
            <Chip
              key={x.name}
              small
              label={x.name}
              onPress={() => {
                onAdd(x.full);
                setText("");
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function groupByAisle(items: StashItem[]) {
  return AISLES.map((a) => ({
    aisle: a,
    items: items
      .filter((x) => normAisle(x.aisle) === a)
      .sort((x, y) => x.name.localeCompare(y.name)),
  })).filter((g) => g.items.length);
}

function SmallBtn({
  icon,
  label,
  onPress,
  active,
}: {
  icon: React.ComponentProps<typeof Icon>["name"];
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel={label}
      style={{
        width: 34,
        height: 34,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? t.accSoft : t.surf,
      }}
    >
      <Icon name={icon} size={18} color={active ? t.accInk : t.ink} />
    </Pressable>
  );
}

function StashScreen() {
  const t = useTheme();
  const tr = useT();
  const {
    cooks,
    stash,
    putStash,
    removeStash,
    products,
    family,
    shopTarget,
    moveStash,
    profile,
  } = useStore();
  const lang = useLang();
  initFoods(normName);
  const [tab, setTab] = useState<Tab>("grab");
  // The Stash item whose use-by date is being set.
  const [dateFor, setDateFor] = useState<string | null>(null);
  // Next thing typed on the shopping list isn't food (shampoo, foil…).
  const [nonFood, setNonFood] = useState(false);
  const useByText = (x: StashItem) => {
    if (!x.useBy) return "";
    const d = daysToUseBy(x.useBy);
    return d < 0
      ? tr("useBy.past")
      : d === 0
        ? tr("useBy.today")
        : d === 1
          ? tr("useBy.tomorrow")
          : tr("useBy.inDays", { n: d });
  };
  const setUseBy = (x: StashItem, days: number | null) => {
    putStash([{ ...x, useBy: days == null ? null : useByIn(days), updatedAt: Date.now() }]);
    setDateFor(null);
  };
  const [note, setNote] = useState<string | null>(null);
  const [list, setList] = useState<List>("all");
  const cooked = useMemo(() => leftovers(cooks, Date.now()), [cooks]);
  const shown = (x: StashItem) =>
    !family || list === "all" || (list === "family") === !!x.family;
  const allGrab = stash.filter((x) => x.where === "grab");
  const grab = allGrab.filter(shown);
  const have = stash.filter((x) => x.where === "stash" && shown(x));
  /** Where something typed in goes: the chosen list, or your default. */
  const addFamily =
    family && list !== "all"
      ? list === "family"
        ? family.id
        : null
      : shopTarget;
  const famFields = (fam: string | null | undefined) =>
    fam ? { family: fam, addedBy: profile.name } : {};

  /** Long-press: move an item between your own list and the family's. */
  const move = (x: StashItem) => {
    if (!family) return;
    moveStash([x.id], !x.family);
    setNote(
      tr(x.family ? "stash.movedMine" : "stash.movedFamily", { name: x.name }),
    );
  };

  /** Small line under the name: who added a family item. */
  const famTag = (x: StashItem) =>
    x.family ? (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Icon name="people" size={13} color={t.mute} />
        <Txt variant="small" numberOfLines={1}>
          {x.addedBy && x.addedBy !== profile.name
            ? tr("stash.familyBy", { name: x.addedBy })
            : tr("stash.familyItem")}
        </Txt>
      </View>
    ) : null;

  const addText = (text: string, where: "grab" | "stash", nonFood = false) => {
    const p = parseItemText(text);
    if (nonFood && where === "grab") {
      const now = Date.now();
      putStash([
        {
          id: newId(),
          updatedAt: now,
          name: text.trim(),
          amount: null,
          unit: "",
          aisle: "household",
          where: "grab",
          extra: 0,
          addedAt: now,
          ...famFields(addFamily),
        },
      ]);
      return;
    }
    const now = Date.now();
    if (where === "stash") {
      putStash([
        mergeIntoStash(
          stash,
          { ...p, aisle: guessAisle(p.name), ...famFields(addFamily) },
          now,
          newId,
        ),
      ]);
    } else {
      putStash([
        {
          id: newId(),
          updatedAt: now,
          ...p,
          ...(isSpice({ name: p.name }) ? { amount: null, unit: "" } : {}),
          aisle: guessAisle(p.name),
          where: "grab",
          extra: 0,
          addedAt: now,
          ...famFields(addFamily),
        },
      ]);
    }
  };

  /** Bought it: move into the stash (adds to what you already have). */
  const tickGrab = (g: StashItem) => {
    const now = Date.now();
    // Not food: bought, done. It doesn't go into the Stash.
    if (isHousehold(g)) {
      putStash([{ ...g, deleted: true, updatedAt: now }]);
      setNote(tr("stash.bought", { name: g.name }));
      return;
    }
    const amount =
      g.amount != null ? g.amount + (g.extra ?? 0) : g.extra ? g.extra : null;
    const into = mergeIntoStash(
      stash,
      {
        name: g.name,
        amount,
        unit: g.unit,
        aisle: g.aisle,
        productId: g.productId,
        ...famFields(g.family),
      },
      now,
      newId,
    );
    putStash([into, { ...g, deleted: true, updatedAt: now }]);
    setNote(tr("stash.moved", { name: g.name }));
  };

  const needMore = (s: StashItem) => {
    const now = Date.now();
    if (
      allGrab.some(
        (g) =>
          !!g.family === !!s.family &&
          g.name.toLowerCase() === s.name.toLowerCase(),
      )
    )
      return setNote(tr("stash.alreadyGrab", { name: s.name }));
    putStash([
      { ...s, low: true, updatedAt: now },
      {
        id: newId(),
        updatedAt: now,
        name: s.name,
        amount: null,
        unit: s.unit,
        aisle: s.aisle,
        where: "grab",
        extra: 0,
        productId: s.productId,
        addedAt: now,
        ...famFields(s.family),
      },
    ]);
    setNote(tr("stash.addedGrab", { name: s.name }));
  };

  return (
    <Screen scroll>
      <Txt variant="h1" style={{ marginBottom: 12 }}>
        {tr(t.title("stash"))}
      </Txt>

      {cooked.length ? (
        <View style={{ gap: 8, marginBottom: 18 }}>
          <Txt variant="h2">{tr("cooked.title")}</Txt>
          {cooked.map((c) => (
            <CookedCard key={c.id} c={c} onReward={setNote} />
          ))}
        </View>
      ) : null}

      <Segmented
        options={[
          {
            label: allGrab.length
              ? `${tr("stash.grab")} (${allGrab.length})`
              : tr("stash.grab"),
            value: "grab" as Tab,
          },
          { label: tr("stash.inStash"), value: "stash" as Tab },
          { label: tr("stash.products"), value: "products" as Tab },
        ]}
        value={tab}
        onChange={(v) => {
          setTab(v);
          setNote(null);
        }}
      />
      {family && tab !== "products" ? (
        <View style={{ gap: 6, marginTop: 12 }}>
          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
            {(["all", "mine", "family"] as List[]).map((l) => (
              <Chip
                key={l}
                active={list === l}
                label={tr(`stash.list.${l}` as "stash.list.all")}
                onPress={() => setList(l)}
              />
            ))}
          </View>
          <Txt variant="small">
            {tr(addFamily ? "stash.addsFamily" : "stash.addsMine")}{" "}
            {tr("stash.moveHint")}
          </Txt>
        </View>
      ) : null}
      <View style={{ height: 14 }} />
      {note ? (
        <Banner
          text={note}
          action={
            <Button
              small
              kind="ghost"
              title={tr("common.nice")}
              onPress={() => setNote(null)}
              style={{ alignSelf: "flex-start" }}
            />
          }
        />
      ) : null}

      {tab === "grab" ? (
        <View style={{ gap: 14 }}>
          <AddRow
            placeholder={tr("stash.addGrabHint")}
            onAdd={(x) => {
              addText(x, "grab", nonFood);
              setNonFood(false);
            }}
          />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Chip
              label={tr("stash.nonFood")}
              active={nonFood}
              onPress={() => setNonFood((v) => !v)}
            />
            <Txt variant="small" style={{ flex: 1 }}>
              {tr("stash.nonFoodHint")}
            </Txt>
          </View>
          {!grab.length ? (
            <Card style={{ alignItems: "center", gap: 6, paddingVertical: 22 }}>
              <Txt variant="label">{tr("stash.grabEmpty")}</Txt>
              <Txt variant="small" style={{ textAlign: "center" }}>
                {tr("stash.grabEmptyText")}
              </Txt>
            </Card>
          ) : (
            groupByAisle(grab).map((g) => (
              <View key={g.aisle} style={{ gap: 2 }}>
                <Txt
                  variant="small"
                  style={{
                    fontFamily: t.font.heavy,
                    textTransform: "uppercase",
                    letterSpacing: 0.6,
                  }}
                >
                  {tr(`aisle.${g.aisle}`)}
                </Txt>
                {g.items.map((x) => {
                  const step = stepFor(x.unit);
                  return (
                    <View
                      key={x.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                        paddingVertical: 10,
                        borderBottomWidth: 1.5,
                        borderBottomColor: t.line,
                      }}
                    >
                      <Checkbox checked={false} onChange={() => tickGrab(x)} />
                      <Pressable
                        style={{ flex: 1 }}
                        onLongPress={() => move(x)}
                        delayLongPress={350}
                      >
                        <Txt style={{ fontFamily: t.font.bold }}>{showFoodName(x.name, lang)}</Txt>
                        {famTag(x)}
                        <Txt variant="small" numberOfLines={1}>
                          {[
                            amountText(x.amount, x.unit),
                            x.extra
                              ? tr("stash.extra", {
                                  n:
                                    amountText(x.extra, x.unit) ||
                                    String(x.extra),
                                })
                              : "",
                            x.sources?.map((s) => s.title).join(", "),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </Txt>
                      </Pressable>
                      <SmallBtn
                        icon="remove"
                        label={tr("stash.less")}
                        onPress={() => {
                          const extra = (x.extra ?? 0) - step;
                          const base = x.amount ?? 0;
                          if (base + extra <= 0) removeStash([x.id]);
                          else
                            putStash([{ ...x, extra, updatedAt: Date.now() }]);
                        }}
                      />
                      <SmallBtn
                        icon="add"
                        label={tr("stash.more")}
                        onPress={() =>
                          putStash([
                            {
                              ...x,
                              extra: (x.extra ?? 0) + step,
                              updatedAt: Date.now(),
                            },
                          ])
                        }
                      />
                    </View>
                  );
                })}
              </View>
            ))
          )}
          {grab.length ? (
            <Button
              kind="ghost"
              small
              icon="trash-outline"
              title={tr("stash.clearGrab")}
              onPress={() => removeStash(grab.map((x) => x.id))}
              style={{ alignSelf: "flex-start" }}
            />
          ) : null}
        </View>
      ) : null}

      {tab === "stash" ? (
        <View style={{ gap: 14 }}>
          <AddRow
            placeholder={tr("stash.addHaveHint")}
            onAdd={(x) => addText(x, "stash")}
          />
          {have.length ? <Txt variant="small">{tr("useBy.hint")}</Txt> : null}
          {!have.length ? (
            <Card style={{ alignItems: "center", gap: 6, paddingVertical: 22 }}>
              <Txt variant="label">{tr("stash.haveEmpty")}</Txt>
              <Txt variant="small" style={{ textAlign: "center" }}>
                {tr("stash.haveEmptyText")}
              </Txt>
            </Card>
          ) : (
            groupByAisle(have).map((g) => (
              <View key={g.aisle} style={{ gap: 2 }}>
                <Txt
                  variant="small"
                  style={{
                    fontFamily: t.font.heavy,
                    textTransform: "uppercase",
                    letterSpacing: 0.6,
                  }}
                >
                  {tr(`aisle.${g.aisle}`)}
                </Txt>
                {g.items.map((x) => {
                  const step = stepFor(x.unit);
                  return (
                    <View
                      key={x.id}
                      style={{ borderBottomWidth: 1.5, borderBottomColor: t.line }}
                    >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        paddingVertical: 10,
                      }}
                    >
                      <Pressable
                        style={{ flex: 1 }}
                        onPress={() => setDateFor(dateFor === x.id ? null : x.id)}
                        onLongPress={() => move(x)}
                        delayLongPress={350}
                      >
                        <Txt style={{ fontFamily: t.font.bold }}>{showFoodName(x.name, lang)}</Txt>
                        {famTag(x)}
                        <Txt
                          variant="small"
                          style={
                            x.low
                              ? { color: t.gold, fontFamily: t.font.bold }
                              : undefined
                          }
                        >
                          {[
                            isSpice(x) ? "" : amountText(x.amount, x.unit),
                            x.low ? tr(isSpice(x) ? "stash.spiceLow" : "stash.low") : "",
                          ]
                            .filter(Boolean)
                            .join(" · ") || tr("stash.some")}
                        </Txt>
                        {x.useBy ? (
                          <Txt
                            variant="small"
                            style={
                              daysToUseBy(x.useBy) <= 2
                                ? { color: daysToUseBy(x.useBy) < 0 ? "#d64545" : t.gold, fontFamily: t.font.bold }
                                : undefined
                            }
                          >
                            {useByText(x)}
                          </Txt>
                        ) : null}
                      </Pressable>
                      {isSpice(x) && x.low ? (
                        <SmallBtn
                          icon="checkmark"
                          label={tr("stash.spiceFine")}
                          onPress={() =>
                            putStash([
                              { ...x, low: false, uses: SPICE_USES, updatedAt: Date.now() },
                            ])
                          }
                        />
                      ) : null}
                      {x.amount != null && !isSpice(x) ? (
                        <>
                          <SmallBtn
                            icon="remove"
                            label={tr("stash.less")}
                            onPress={() =>
                              putStash([
                                {
                                  ...x,
                                  amount: Math.max(0, (x.amount ?? 0) - step),
                                  updatedAt: Date.now(),
                                },
                              ])
                            }
                          />
                          <SmallBtn
                            icon="add"
                            label={tr("stash.more")}
                            onPress={() =>
                              putStash([
                                {
                                  ...x,
                                  amount: (x.amount ?? 0) + step,
                                  updatedAt: Date.now(),
                                },
                              ])
                            }
                          />
                        </>
                      ) : null}
                      <SmallBtn
                        icon="cart-outline"
                        label={tr("stash.needMore")}
                        active={x.low}
                        onPress={() => needMore(x)}
                      />
                      <SmallBtn
                        icon="close"
                        label={tr("stash.remove")}
                        onPress={() => removeStash([x.id])}
                      />
                    </View>
                    {dateFor === x.id ? (
                      <View style={{ gap: 6, paddingVertical: 10 }}>
                        <Txt variant="small">{tr("useBy.pick", { name: showFoodName(x.name, lang) })}</Txt>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                          {([
                            [0, "useBy.d0"],
                            [1, "useBy.d1"],
                            [2, "useBy.d2"],
                            [3, "useBy.d3"],
                            [5, "useBy.d5"],
                            [7, "useBy.d7"],
                            [14, "useBy.d14"],
                            [30, "useBy.d30"],
                          ] as const).map(([d, k]) => (
                            <Chip
                              key={d}
                              label={tr(k)}
                              active={!!x.useBy && daysToUseBy(x.useBy) === d}
                              onPress={() => setUseBy(x, d)}
                            />
                          ))}
                          {x.useBy ? (
                            <Chip label={tr("useBy.clear")} onPress={() => setUseBy(x, null)} />
                          ) : null}
                        </View>
                      </View>
                    ) : null}
                    </View>
                  );
                })}
              </View>
            ))
          )}
        </View>
      ) : null}

      {tab === "products" ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {Platform.OS !== "web" ? (
              <Button
                icon="barcode-outline"
                title={tr("product.scan")}
                onPress={() => router.push("/scan")}
                style={{ flex: 1 }}
              />
            ) : null}
            <Button
              kind="secondary"
              icon="add"
              title={tr("product.add")}
              onPress={() => router.push("/product")}
              style={{ flex: 1 }}
            />
          </View>
          {!products.length ? (
            <Card style={{ alignItems: "center", gap: 6, paddingVertical: 22 }}>
              <Txt variant="label">{tr("product.empty")}</Txt>
              <Txt variant="small" style={{ textAlign: "center" }}>
                {Platform.OS === "web"
                  ? tr("product.emptyWeb")
                  : tr("product.emptyText")}
              </Txt>
            </Card>
          ) : (
            products.map((p) => (
              <Card
                key={p.id}
                onPress={() =>
                  router.push({ pathname: "/product", params: { id: p.id } })
                }
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                {p.imageUrl ? (
                  <Image
                    source={{ uri: p.imageUrl }}
                    style={{ width: 44, height: 44, borderRadius: 10 }}
                    resizeMode="contain"
                  />
                ) : (
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 10,
                      backgroundColor: t.surf,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="pricetag-outline" size={20} color={t.mute} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Txt variant="label" numberOfLines={1}>
                    {p.name}
                  </Txt>
                  <Txt variant="small" numberOfLines={1}>
                    {[
                      p.brand,
                      amountText(p.amount, p.unit),
                      p.nutrition ? `${p.nutrition.kcal} kcal/100` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Txt>
                </View>
                <SmallBtn
                  icon="cart-outline"
                  label={tr("product.toGrab")}
                  onPress={() => {
                    const now = Date.now();
                    putStash([
                      {
                        id: newId(),
                        updatedAt: now,
                        name: p.name,
                        amount: p.amount,
                        unit: p.unit,
                        aisle: p.aisle,
                        where: "grab",
                        extra: 0,
                        productId: p.id,
                        addedAt: now,
                      },
                    ]);
                    setNote(tr("stash.addedGrab", { name: p.name }));
                  }}
                />
                <SmallBtn
                  icon="home-outline"
                  label={tr("product.toStash")}
                  onPress={() => {
                    putStash([
                      mergeIntoStash(
                        stash,
                        {
                          name: p.name,
                          amount: p.amount,
                          unit: p.unit,
                          aisle: p.aisle,
                          productId: p.id,
                        },
                        Date.now(),
                        newId,
                      ),
                    ]);
                    setNote(tr("stash.addedStash", { name: p.name }));
                  }}
                />
              </Card>
            ))
          )}
        </View>
      ) : null}
    </Screen>
  );
}

export default withSection("stash", StashScreen);
