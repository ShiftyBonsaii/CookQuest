import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { Banner, Button, Input, Screen, Segmented, TopBar, Txt } from '../components/ui';
import { AIError } from '../lib/ai/provider';
import { extractFromLink, extractFromText, findUrl } from '../lib/ai/extract';
import { useStore } from '../lib/store';

type Mode = 'text' | 'link';

const WAIT_LINES = ['Reading the recipe…', 'Finding the ingredients…', 'Tidying up the steps…', 'Estimating calories…'];

export default function AddRecipe() {
  const { shared } = useLocalSearchParams<{ shared?: string }>();
  const { profile, setDraft } = useStore();
  const [mode, setMode] = useState<Mode>('text');
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [waitLine, setWaitLine] = useState(0);
  const [error, setError] = useState<{ msg: string; kind: string } | null>(null);
  const autoRan = useRef(false);

  const noKey = profile.ai.provider === 'gemini' ? !profile.ai.geminiKey : !profile.ai.claudeKey;

  async function run(m: Mode, value: string) {
    setError(null);
    setBusy(true);
    setWaitLine(0);
    const iv = setInterval(() => setWaitLine((n) => (n + 1) % WAIT_LINES.length), 2200);
    try {
      const url = m === 'link' ? findUrl(value) ?? value.trim() : null;
      if (m === 'link' && !/^https?:\/\//i.test(url ?? '')) throw new AIError('That doesn\'t look like a link. It should start with https://', 'bad-output');
      const draft = url ? await extractFromLink(url, profile.ai) : await extractFromText(value, profile.ai);
      setDraft(draft);
      router.replace('/review');
    } catch (e) {
      if (e instanceof AIError) setError({ msg: e.message, kind: e.kind });
      else setError({ msg: e instanceof Error ? e.message : String(e), kind: 'other' });
    } finally {
      clearInterval(iv);
      setBusy(false);
    }
  }

  // Something was shared from another app: fill it in and start right away.
  useEffect(() => {
    if (!shared || autoRan.current) return;
    autoRan.current = true;
    const url = findUrl(shared);
    const isJustLink = url && shared.trim().length - url.length < 40;
    if (isJustLink) {
      setMode('link');
      setLink(url!);
      if (!noKey) run('link', url!);
    } else {
      setMode('text');
      setText(shared);
      if (!noKey) run('text', shared);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared]);

  async function pasteFromClipboard() {
    const clip = await Clipboard.getStringAsync();
    if (!clip) return;
    if (mode === 'link') setLink(findUrl(clip) ?? clip);
    else setText(clip);
  }

  function manual() {
    setDraft({ title: '', servings: 2, tags: [], ingredients: [], steps: [], emoji: '🍽️' });
    router.replace('/review');
  }

  const value = mode === 'text' ? text : link;

  return (
    <Screen edges={['top', 'bottom']} scroll={false}>
      <TopBar title="Add a recipe" onBack={() => router.back()} />
      <View style={{ padding: 18, paddingTop: 4, gap: 14, flex: 1 }}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { label: 'Paste text', value: 'text' },
            { label: 'From a link', value: 'link' },
          ]}
        />
        {noKey ? (
          <Banner
            text="The AI helper needs your free Gemini key before it can read recipes."
            action={<Button small kind="secondary" title="Set up AI" icon="sparkles-outline" onPress={() => router.push('/settings')} />}
          />
        ) : null}
        {mode === 'text' ? (
          <Input
            multiline
            value={text}
            onChangeText={setText}
            placeholder={'Paste the whole recipe here: ingredients, steps, even the chatty bits. The AI picks out what matters.'}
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
            onSubmitEditing={() => link && !noKey && run('link', link)}
          />
        )}
        <Txt variant="small">
          {mode === 'link'
            ? 'Works with most recipe websites. For Instagram or TikTok, pasting the caption text usually works better.'
            : Platform.OS === 'web'
              ? 'Tip: copy the recipe from any page and paste it here.'
              : 'Or share a page or post straight from your browser or Instagram to this app.'}
        </Txt>
        {error ? (
          <Banner
            kind="error"
            text={error.msg}
            action={
              error.kind === 'bad-key' || error.kind === 'no-key' ? (
                <Button small kind="secondary" title="Check AI settings" onPress={() => router.push('/settings')} />
              ) : null
            }
          />
        ) : null}
        <Button
          title={busy ? WAIT_LINES[waitLine] : 'Extract recipe'}
          icon={busy ? undefined : 'sparkles'}
          loading={false}
          disabled={busy || noKey || !value.trim()}
          onPress={() => run(mode, value)}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {Platform.OS !== 'web' ? <Button kind="ghost" small title="Paste from clipboard" icon="clipboard-outline" onPress={pasteFromClipboard} /> : <View />}
          <Button kind="ghost" small title="Type it in myself" onPress={manual} />
        </View>
      </View>
    </Screen>
  );
}
