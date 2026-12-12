import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Image, Platform, Pressable, View } from "react-native";
import {
  Banner,
  Button,
  Icon,
  Input,
  Screen,
  Segmented,
  TopBar,
  Txt,
} from "../components/ui";
import { AIError } from "../lib/ai/provider";
import { errorText } from "../lib/ai/errors";
import { cookContext } from "../lib/goals";
import {
  extractFromImages,
  extractFromLink,
  extractFromVideo,
  youTubeId,
  extractFromText,
  findUrl,
} from "../lib/ai/extract";
import { pickRecipePhotos } from "../lib/photo";
import { useT } from "../lib/i18n";
import { shareCodeIn } from "../lib/share";
import { useStore } from "../lib/store";
import { withSection } from "../lib/theme";

type Mode = "text" | "link" | "photo";
type Photo = { mime: string; base64: string; uri: string };
const MAX_PHOTOS = 5;

const WAIT_LINES = [
  "add.wait1",
  "add.wait2",
  "add.wait3",
  "add.wait4",
] as const;

function AddRecipe() {
  const { shared } = useLocalSearchParams<{ shared?: string }>();
  const { profile, setDraft } = useStore();
  const tr = useT();
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [waitLine, setWaitLine] = useState(0);
  const [error, setError] = useState<{ msg: string; kind: string } | null>(
    null,
  );
  const autoRan = useRef(false);

  const noKey =
    profile.ai.provider === "gemini"
      ? !profile.ai.geminiKey
      : !profile.ai.claudeKey;

  async function run(m: Mode, value: string) {
    // A CookQuest share link: open the shared recipe, no AI needed.
    const code = m === "photo" ? null : shareCodeIn(value);
    if (code) {
      router.replace(`/r/${code}`);
      return;
    }
    setError(null);
    setBusy(true);
    setWaitLine(0);
    const iv = setInterval(
      () => setWaitLine((n) => (n + 1) % WAIT_LINES.length),
      2200,
    );
    try {
      const url = m === "link" ? (findUrl(value) ?? value.trim()) : null;
      if (m === "link" && !/^https?:\/\//i.test(url ?? ""))
        throw new AIError("add.notLink", "bad-output");
      const draft =
        m === "photo"
          ? await extractFromImages(
              photos.map(({ mime, base64 }) => ({ mime, base64 })),
              profile.ai,
              cookContext(profile),
            )
          : url
            ? youTubeId(url)
              ? await extractFromVideo(url, profile.ai, cookContext(profile))
              : await extractFromLink(url, profile.ai, cookContext(profile))
            : await extractFromText(value, profile.ai, cookContext(profile));
      setDraft(draft);
      router.replace("/review");
    } catch (e) {
      if (e instanceof AIError)
        setError({ msg: errorText(e, tr), kind: e.kind });
      else
        setError({
          msg: e instanceof Error ? e.message : String(e),
          kind: "other",
        });
    } finally {
      clearInterval(iv);
      setBusy(false);
    }
  }

  // Something was shared from another app: fill it in and start right away.
  useEffect(() => {
    if (!shared || autoRan.current) return;
    autoRan.current = true;
    const code = shareCodeIn(shared);
    if (code) {
      router.replace(`/r/${code}`);
      return;
    }
    const url = findUrl(shared);
    const isJustLink = url && shared.trim().length - url.length < 40;
    if (isJustLink) {
      setMode("link");
      setLink(url!);
      if (!noKey) run("link", url!);
    } else {
      setMode("text");
      setText(shared);
      if (!noKey) run("text", shared);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared]);

  async function pasteFromClipboard() {
    const clip = await Clipboard.getStringAsync();
    if (!clip) return;
    if (mode === "link") setLink(findUrl(clip) ?? clip);
    else setText(clip);
  }

  function manual() {
    setDraft({
      title: "",
      servings: 2,
      tags: [],
      ingredients: [],
      steps: [],
      emoji: "",
    });
    router.replace("/review");
  }

  const value =
    mode === "text"
      ? text
      : mode === "link"
        ? link
        : photos.length
          ? "photo"
          : "";

  async function addPhotos(src: "camera" | "library") {
    try {
      const got = await pickRecipePhotos(src, MAX_PHOTOS - photos.length);
      if (got.length) setPhotos((p) => [...p, ...got].slice(0, MAX_PHOTOS));
    } catch {
      // cancelled or not allowed
    }
  }

  return (
    <Screen edges={["top", "bottom"]} scroll={false}>
      <TopBar title={tr("add.title")} onBack={() => router.back()} />
      <View style={{ padding: 18, paddingTop: 4, gap: 14, flex: 1 }}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { label: tr("add.pasteText"), value: "text" },
            { label: tr("add.fromLink"), value: "link" },
            { label: tr("add.fromPhoto"), value: "photo" },
          ]}
        />
        {noKey ? (
          <Banner
            text={tr("add.needKey")}
            action={
              <Button
                small
                kind="secondary"
                title={tr("recipes.setupAI")}
                icon="sparkles-outline"
                onPress={() => router.push("/settings")}
              />
            }
          />
        ) : null}
        {mode === "photo" ? (
          <View style={{ gap: 10 }}>
            {photos.length ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {photos.map((p, i) => (
                  <View key={p.uri}>
                    <Image
                      source={{ uri: p.uri }}
                      style={{ width: 96, height: 128, borderRadius: 14 }}
                      resizeMode="cover"
                    />
                    <Pressable
                      onPress={() =>
                        setPhotos((list) => list.filter((_, k) => k !== i))
                      }
                      accessibilityLabel={tr("me.removePhoto")}
                      hitSlop={8}
                      style={{
                        position: "absolute",
                        top: 4,
                        right: 4,
                        width: 26,
                        height: 26,
                        borderRadius: 13,
                        backgroundColor: "rgba(0,0,0,0.6)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Icon name="close" size={16} color="#ffffff" />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
            {photos.length < MAX_PHOTOS ? (
              <View style={{ flexDirection: "row", gap: 8 }}>
                {Platform.OS !== "web" ? (
                  <Button
                    kind="secondary"
                    small
                    icon="camera-outline"
                    title={tr("me.takePhoto")}
                    onPress={() => addPhotos("camera")}
                    style={{ flex: 1 }}
                  />
                ) : null}
                <Button
                  kind="secondary"
                  small
                  icon="images-outline"
                  title={tr("me.choosePhoto")}
                  onPress={() => addPhotos("library")}
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
          </View>
        ) : mode === "text" ? (
          <Input
            multiline
            value={text}
            onChangeText={setText}
            placeholder={tr("add.placeholder")}
            style={{ minHeight: 220, flexShrink: 1 }}
          />
        ) : (
          <Input
            value={link}
            onChangeText={setLink}
            placeholder="https://…"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            onSubmitEditing={() => link && !noKey && run("link", link)}
          />
        )}
        <Txt variant="small">
          {mode === "photo"
            ? tr("add.photoHint")
            : mode === "link"
              ? tr("add.linkHint")
              : Platform.OS === "web"
                ? tr("add.webHint")
                : tr("add.shareHint")}
        </Txt>
        {error ? (
          <Banner
            kind="error"
            text={error.msg}
            action={
              error.kind === "bad-key" || error.kind === "no-key" ? (
                <Button
                  small
                  kind="secondary"
                  title={tr("add.checkAI")}
                  onPress={() => router.push("/settings")}
                />
              ) : null
            }
          />
        ) : null}
        <Button
          title={busy ? tr(WAIT_LINES[waitLine]) : tr("add.extract")}
          icon={busy ? undefined : "sparkles"}
          loading={false}
          disabled={busy || !value.trim() || (noKey && !shareCodeIn(value))}
          onPress={() => run(mode, value)}
        />
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          {Platform.OS !== "web" ? (
            <Button
              kind="ghost"
              small
              title={tr("add.paste")}
              icon="clipboard-outline"
              onPress={pasteFromClipboard}
            />
          ) : (
            <View />
          )}
          <Button
            kind="ghost"
            small
            title={tr("add.manual")}
            onPress={manual}
          />
        </View>
      </View>
    </Screen>
  );
}

export default withSection("recipes", AddRecipe);
