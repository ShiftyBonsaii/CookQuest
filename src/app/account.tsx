import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Banner, Button, Card, Field, Input, Screen, Segmented, TopBar, Txt } from '../components/ui';
import { BUILT_IN_SUPABASE } from '../lib/config';
import { useT } from '../lib/i18n';
import { useStore } from '../lib/store';
import { withSection } from '../lib/theme';

function openUrl(url: string) {
  if (Platform.OS === 'web') window.open(url, '_blank');
  else Linking.openURL(url);
}

function Account() {
  const tr = useT();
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
        setMsg({ ok: true, text: tr('account.okSignedIn') });
      } else {
        const r = await signUp(email, password);
        setMsg({
          ok: true,
          text: r === 'signed-in' ? tr('account.okCreated') : tr('account.checkEmail'),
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
      <TopBar title={tr('account.title')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/me'))} />
      <Txt variant="mute" style={{ marginBottom: 14 }}>
        {tr('account.intro')}
      </Txt>

      {session ? (
        <Card style={{ gap: 10 }}>
          <Txt variant="title">{tr('account.signedIn')}</Txt>
          <Txt variant="mute">{session.user.email}</Txt>
          <Txt variant="small">
            {syncStatus === 'syncing'
              ? tr('account.syncing')
              : syncStatus === 'error'
                ? tr('account.problem', { error: syncError ?? '' })
                : lastSyncedAt
                  ? tr('account.last', { time: new Date(lastSyncedAt).toLocaleTimeString() })
                  : tr('account.waiting')}
          </Txt>
          <Button title={tr('account.syncNow')} icon="sync" onPress={syncNow} loading={syncStatus === 'syncing'} />
          <Button kind="secondary" title={tr('account.signOut')} onPress={signOut} />
        </Card>
      ) : (
        <>
          {BUILT_IN_SUPABASE ? null : <Card style={{ gap: 4, marginBottom: 16 }}>
            <Txt variant="title" style={{ marginBottom: 6 }}>
              {tr('account.connect')}
            </Txt>
            <Txt variant="small" style={{ marginBottom: 10 }}>
              {tr('account.connectHint')}
            </Txt>
            <Field label={tr('account.url')}>
              <Input value={url} onChangeText={setUrl} placeholder="https://xxxx.supabase.co" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            </Field>
            <Field label={tr('account.key')}>
              <Input value={key} onChangeText={setKey} placeholder="eyJ… / sb_publishable_…" autoCapitalize="none" autoCorrect={false} />
            </Field>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button
                small
                title={configured && url.trim() === prefs.supabaseUrl && key.trim() === prefs.supabaseKey ? tr('common.saved') : tr('common.save')}
                disabled={!url.trim() || !key.trim()}
                onPress={() => updatePrefs({ supabaseUrl: url.trim(), supabaseKey: key.trim() })}
                style={{ flex: 1 }}
              />
              <Button small kind="secondary" icon="open-outline" title={tr('account.openSupabase')} onPress={() => openUrl('https://supabase.com/dashboard')} style={{ flex: 1 }} />
            </View>
          </Card>}

          <Card style={{ gap: 4, opacity: configured ? 1 : 0.5 }} pointerEvents={configured ? 'auto' : 'none'}>
            <Txt variant="title" style={{ marginBottom: 10 }}>
              {BUILT_IN_SUPABASE ? tr('account.signIn') : tr('account.signInStep')}
            </Txt>
            {!configured ? (
              <Txt variant="small" style={{ marginBottom: 10 }}>
                {tr('account.fillFirst')}
              </Txt>
            ) : null}
            <Field label="">
              <Segmented
                value={mode}
                onChange={setMode}
                options={[
                  { label: tr('account.haveAccount'), value: 'in' },
                  { label: tr('account.newAccount'), value: 'up' },
                ]}
              />
            </Field>
            <Field label={tr('account.email')}>
              <Input value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" editable={configured} />
            </Field>
            <Field label={tr('account.password')} hint={mode === 'up' ? tr('account.pwHint') : undefined}>
              <Input value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" editable={configured} />
            </Field>
            <Button title={mode === 'in' ? tr('account.signIn') : tr('account.create')} onPress={submit} loading={busy} disabled={!configured || !email || password.length < 6} />
          </Card>
        </>
      )}
      {msg ? <View style={{ marginTop: 12 }}><Banner kind={msg.ok ? 'info' : 'error'} text={msg.text} /></View> : null}
    </Screen>
  );
}

export default withSection('me', Account);
