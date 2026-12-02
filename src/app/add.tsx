import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { Banner, Button, Input, Screen, Segmented, TopBar, Txt } from '../components/ui';
import { AIError } from '../lib/ai/provider';
import { errorText } from '../lib/ai/errors';
import { cookContext } from '../lib/goals';
import { extractFromLink, extractFromText, findUrl } from '../lib/ai/extract';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { withSection } from '../lib/theme';

type Mode = 'text' | 'link';

const WAIT_LINES = ['add.wait1', 'add.wait2', 'add.wait3', 'add.wait4'] as const;

function AddRecipe() {
  const { shared } = useLocalSearchParams<{ shared?: string }>();
  const { profile, setDraft } = useStore();
  const tr = useT();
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
      if (m === 'link' && !/^https?:\/\//i.test(url ?? '')) throw new AIError('add.notLink', 'bad-output');
      const draft = url ? await extractFromLink(url, profile.ai, cookContext(profile)) : await extractFromText(value, profile.ai, cookContext(profile));
      setDraft(draft);
      router.replace('/review');
    } catch (e) {
      if (e instanceof AIError) setError({ msg: errorText(e, tr), kind: e.kind });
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
      <TopBar title={tr('add.title')} onBack={() => router.back()} />
      <View style={{ padding: 18, paddingTop: 4, gap: 14, flex: 1 }}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { label: tr('add.pasteText'), value: 'text' },
            { label: tr('add.fromLink'), value: 'link' },
          ]}
        />
        {noKey ? (
          <Banner
            text={tr('add.needKey')}
            action={<Button small kind="secondary" title={tr('recipes.setupAI')} icon="sparkles-outline" onPress={() => router.push('/settings')} />}
          />
        ) : null}
        {mode === 'text' ? (
          <Input
            multiline
            value={text}
            onChangeText={setText}
            placeholder={tr('add.placeholder')}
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
            ? tr('add.linkHint')
            : Platform.OS === 'web'
              ? tr('add.webHint')
              : tr('add.shareHint')}
        </Txt>
        {error ? (
          <Banner
            kind="error"
            text={error.msg}
            action={
              error.kind === 'bad-key' || error.kind === 'no-key' ? (
                <Button small kind="secondary" title={tr('add.checkAI')} onPress={() => router.push('/settings')} />
              ) : null
            }
          />
        ) : null}
        <Button
          title={busy ? tr(WAIT_LINES[waitLine]) : tr('add.extract')}
          icon={busy ? undefined : 'sparkles'}
          loading={false}
          disabled={busy || noKey || !value.trim()}
          onPress={() => run(mode, value)}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {Platform.OS !== 'web' ? <Button kind="ghost" small title={tr('add.paste')} icon="clipboard-outline" onPress={pasteFromClipboard} /> : <View />}
          <Button kind="ghost" small title={tr('add.manual')} onPress={manual} />
        </View>
      </View>
    </Screen>
  );
}

export default withSection('recipes', AddRecipe);
