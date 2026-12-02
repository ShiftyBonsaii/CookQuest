import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Banner, Button, Card, Field, Input, Screen, Segmented, TopBar, Txt } from '../components/ui';
import { useStore } from '../lib/store';

function openUrl(url: string) {
  if (Platform.OS === 'web') window.open(url, '_blank');
  else Linking.openURL(url);
}

export default function Account() {
  const { prefs, updatePrefs, session, signIn, signUp, signOut, syncNow, syncStatus, syncError, lastSyncedAt } = useStore();
  const [url, setUrl] = useState(prefs.supabaseUrl);
  const [key, setKey] = useState(prefs.supabaseKey);
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const configured = !!prefs.supabaseUrl && !!prefs.supabaseKey;

  async function submit() {
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'in') {
        await signIn(email, password);
        setMsg({ ok: true, text: 'Signed in. Syncing your recipes now.' });
      } else {
        const r = await signUp(email, password);
        setMsg({
          ok: true,
          text: r === 'signed-in' ? 'Account created and signed in.' : 'Account created. Check your email for a confirmation link, then come back and sign in.',
        });
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title="Sync & account" onBack={() => (router.canGoBack() ? router.back() : router.replace('/me'))} />
      <Txt variant="mute" style={{ marginBottom: 14 }}>
        Without an account, recipes stay on this device only. Sign in on your phone and on your PC with the same email to see the same recipes on both.
      </Txt>

      {session ? (
        <Card style={{ gap: 10 }}>
          <Txt variant="title">Signed in</Txt>
          <Txt variant="mute">{session.user.email}</Txt>
          <Txt variant="small">
            {syncStatus === 'syncing'
              ? 'Syncing…'
              : syncStatus === 'error'
                ? `Sync problem: ${syncError}`
                : lastSyncedAt
                  ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}`
                  : 'Waiting to sync'}
          </Txt>
          <Button title="Sync now" icon="sync" onPress={syncNow} loading={syncStatus === 'syncing'} />
          <Button kind="secondary" title="Sign out" onPress={signOut} />
        </Card>
      ) : (
        <>
          <Card style={{ gap: 4, marginBottom: 16 }}>
            <Txt variant="title" style={{ marginBottom: 6 }}>
              1. Connect your free Supabase project
            </Txt>
            <Txt variant="small" style={{ marginBottom: 10 }}>
              In Supabase: Project Settings → API. Copy the Project URL and the anon / publishable key.
            </Txt>
            <Field label="Project URL">
              <Input value={url} onChangeText={setUrl} placeholder="https://xxxx.supabase.co" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            </Field>
            <Field label="Anon / publishable key">
              <Input value={key} onChangeText={setKey} placeholder="eyJ… or sb_publishable_…" autoCapitalize="none" autoCorrect={false} />
            </Field>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                small
                title={configured && url.trim() === prefs.supabaseUrl && key.trim() === prefs.supabaseKey ? 'Saved ✓' : 'Save'}
                disabled={!url.trim() || !key.trim()}
                onPress={() => updatePrefs({ supabaseUrl: url.trim(), supabaseKey: key.trim() })}
                style={{ flex: 1 }}
              />
              <Button small kind="secondary" icon="open-outline" title="Open Supabase" onPress={() => openUrl('https://supabase.com/dashboard')} style={{ flex: 1 }} />
            </View>
          </Card>

          <Card style={{ gap: 4, opacity: configured ? 1 : 0.5 }} pointerEvents={configured ? 'auto' : 'none'}>
            <Txt variant="title" style={{ marginBottom: 10 }}>
              2. Sign in
            </Txt>
            {!configured ? (
              <Txt variant="small" style={{ marginBottom: 10 }}>
                Fill in step 1 and press Save first, then you can sign in here.
              </Txt>
            ) : null}
            <Field label="">
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { label: 'I have an account', value: 'in' },
                  { label: 'New account', value: 'up' },
                ]}
              />
            </Field>
            <Field label="Email">
              <Input value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" editable={configured} />
            </Field>
            <Field label="Password" hint={mode === 'up' ? 'At least 6 characters.' : undefined}>
              <Input value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" editable={configured} />
            </Field>
            <Button title={mode === 'in' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} disabled={!configured || !email || password.length < 6} />
          </Card>
        </>
      )}
      {msg ? <View style={{ marginTop: 12 }}><Banner kind={msg.ok ? 'info' : 'error'} text={msg.text} /></View> : null}
    </Screen>
  );
}
