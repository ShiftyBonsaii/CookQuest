import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import { Banner, Button, Card, Icon, Input, Option, Screen, TopBar, Txt } from '../components/ui';
import { useT, type TKey } from '../lib/i18n';
import { useStore } from '../lib/store';
import { FamilySetupError } from '../lib/sync';
import { useTheme, withSection } from '../lib/theme';

/** Share a shopping list and Stash with the people you live with. */
function FamilyScreen() {
  const t = useTheme();
  const tr = useT();
  const { session, family, familyProblem, startFamily, joinFamilyCode, leaveMyFamily, profile, updateProfile } = useStore();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'start' | 'join' | 'leave' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sureLeave, setSureLeave] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/me'));

  const run = async (what: 'start' | 'join' | 'leave', fn: () => Promise<void>) => {
    setErr(null);
    setNote(null);
    setBusy(what);
    try {
      await fn();
      if (what === 'leave') setNote(tr('family.left'));
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      setErr(
        e instanceof FamilySetupError
          ? tr('family.needsSetup')
          : /code not found/i.test(m)
            ? tr('family.badCode')
            : /already in a family/i.test(m)
              ? tr('family.already')
              : m,
      );
    } finally {
      setBusy(null);
      setSureLeave(false);
    }
  };

  const shareCode = async () => {
    if (!family) return;
    const text = tr('family.shareText', { name: family.name, code: family.code });
    if (Platform.OS === 'web') {
      await Clipboard.setStringAsync(family.code);
      setNote(tr('family.copied'));
    } else {
      Share.share({ message: text }).catch(() => {});
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={tr('family.title')} onBack={back} />
      <View style={{ gap: 12 }}>
        {!session ? (
          <Card style={{ gap: 10 }}>
            <Txt variant="label">{tr('family.signInFirst')}</Txt>
            <Txt variant="small">{tr('family.signInText')}</Txt>
            <Button icon="cloud-outline" title={tr('me.sync')} onPress={() => router.push('/account')} />
          </Card>
        ) : null}
        {session && familyProblem === 'setup' && !family ? <Banner kind="error" text={tr('family.needsSetup')} /> : null}
        {err ? <Banner kind="error" text={err} /> : null}
        {note ? <Banner text={note} /> : null}

        {session && family ? (
          <>
            <View style={{ backgroundColor: t.night, borderRadius: t.r(24), padding: 18, gap: 6 }}>
              <Text style={{ fontFamily: t.font.regular, fontSize: 13, color: t.nightMute }}>{tr('family.yours')}</Text>
              <Text style={{ fontFamily: t.font.display, fontSize: 32, lineHeight: 38, color: t.onNight }}>{family.name}</Text>
              <Text style={{ fontFamily: t.font.regular, fontSize: 13, color: t.nightMute, marginTop: 8 }}>{tr('family.code')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text selectable style={{ flex: 1, fontFamily: t.font.display, fontSize: 34, letterSpacing: 6, color: t.acc }}>
                  {family.code}
                </Text>
                <Button small icon={Platform.OS === 'web' ? 'copy-outline' : 'share-outline'} title={tr(Platform.OS === 'web' ? 'family.copy' : 'family.share')} onPress={shareCode} />
              </View>
              <Text style={{ fontFamily: t.font.regular, fontSize: 12, color: t.nightMute }}>{tr('family.codeHint')}</Text>
            </View>

            <Card style={{ gap: 4 }}>
              <Txt variant="label" style={{ marginBottom: 6 }}>
                {tr('family.members', { n: family.members.length })}
              </Txt>
              {family.members.map((m) => {
                const me = m.userId === session.user.id;
                const shown = (me ? profile.name || m.name : m.name) || tr('family.noName');
                return (
                  <View key={m.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: me ? t.acc : t.surf, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontFamily: t.font.display, fontSize: 16, color: me ? t.onAcc : t.ink }}>{shown.slice(0, 1).toUpperCase()}</Text>
                    </View>
                    <Txt style={{ flex: 1, fontFamily: t.font.semibold }}>{shown}</Txt>
                    {me ? <Txt variant="small">{tr('family.you')}</Txt> : null}
                  </View>
                );
              })}
            </Card>

            <Card style={{ gap: 8 }}>
              <Txt variant="label">{tr('family.newGoTo')}</Txt>
              <Option surface title={tr('family.toFamily')} text={tr('family.toFamilyText')} on={profile.shopTo !== 'mine'} onPress={() => updateProfile({ shopTo: 'family' })} />
              <Option surface title={tr('family.toMine')} text={tr('family.toMineText')} on={profile.shopTo === 'mine'} onPress={() => updateProfile({ shopTo: 'mine' })} />
            </Card>

            <Card style={{ gap: 8 }}>
              <Txt variant="label">{tr('family.howTitle')}</Txt>
              {(['family.how1', 'family.how2', 'family.how3'] as TKey[]).map((k, i) => (
                <View key={k} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                  <View style={{ marginTop: 1 }}>
                    <Icon name={(['people-outline', 'swap-horizontal-outline', 'person-outline'] as const)[i]} size={18} color={t.ink} />
                  </View>
                  <Txt variant="small" style={{ flex: 1 }}>
                    {tr(k)}
                  </Txt>
                </View>
              ))}
            </Card>

            <Button
              kind={sureLeave ? 'danger' : 'ghost'}
              small
              icon="exit-outline"
              loading={busy === 'leave'}
              title={tr(sureLeave ? 'family.leaveSure' : 'family.leave')}
              onPress={() => (sureLeave ? run('leave', leaveMyFamily) : setSureLeave(true))}
              style={{ alignSelf: 'flex-start' }}
            />
            {sureLeave ? <Txt variant="small">{tr('family.leaveText')}</Txt> : null}
          </>
        ) : null}

        {session && !family ? (
          <>
            <Txt variant="small">{tr('family.intro')}</Txt>
            <Card style={{ gap: 10 }}>
              <Txt variant="label">{tr('family.start')}</Txt>
              <Input value={name} onChangeText={setName} placeholder={tr('family.namePh')} />
              <Button
                icon="people-outline"
                title={tr('family.create')}
                loading={busy === 'start'}
                disabled={!!busy || !name.trim()}
                onPress={() => run('start', () => startFamily(name.trim()))}
              />
            </Card>
            <Card style={{ gap: 10 }}>
              <Txt variant="label">{tr('family.join')}</Txt>
              <Input
                value={code}
                onChangeText={(v) => setCode(v.toUpperCase())}
                placeholder={tr('family.codePh')}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={8}
                style={code ? { letterSpacing: 4, fontFamily: t.font.semibold } : undefined}
              />
              <Button
                kind="secondary"
                icon="enter-outline"
                title={tr('family.joinBtn')}
                loading={busy === 'join'}
                disabled={!!busy || code.trim().length < 6}
                onPress={() => run('join', () => joinFamilyCode(code.trim()))}
              />
              <Txt variant="small">{tr('family.joinHint')}</Txt>
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

export default withSection('me', FamilyScreen);
