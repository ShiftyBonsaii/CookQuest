import Constants from 'expo-constants';
import { checkForUpdate } from '../lib/update';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { Banner, Button, Card, Field, Input, Option, Screen, Segmented, TopBar, Txt } from '../components/ui';
import { listGeminiModels } from '../lib/ai/gemini';
import { AIError, getProvider } from '../lib/ai/provider';
import { errorText } from '../lib/ai/errors';
import { LANGUAGES, useT } from '../lib/i18n';
import { allowReminders, REMINDERS_SUPPORTED } from '../lib/reminders';
import { useStore } from '../lib/store';
import { ACCENTS, isHex, useTheme, withSection } from '../lib/theme';
import type { AIProviderName, ThemeMode } from '../lib/types';

function openUrl(url: string) {
  if (Platform.OS === 'web') window.open(url, '_blank');
  else Linking.openURL(url);
}

function Settings() {
  const t = useTheme();
  const tr = useT();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const { profile, updateProfile, prefs, updatePrefs, clearHistory } = useStore();
  const ai = profile.ai;
  const [geminiKey, setGeminiKey] = useState(ai.geminiKey);
  const [claudeKey, setClaudeKey] = useState(ai.claudeKey);
  const [model, setModel] = useState(ai.geminiModel);
  const [claudeModel, setClaudeModel] = useState(ai.claudeModel);
  const [lang, setLang] = useState(ai.recipeLanguage);
  const [custom, setCustom] = useState(ACCENTS.some((a) => a.value === prefs.accent) ? '' : prefs.accent);
  const [test, setTest] = useState<{ ok: boolean; msg: string } | null>(null);
  const [remindErr, setRemindErr] = useState(false);
  const [sureReset, setSureReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const reminders = prefs.reminders ?? {};
  const toggleReminder = async (k: 'leftovers' | 'shopping' | 'streak') => {
    const next = !reminders[k];
    setRemindErr(false);
    if (next && !(await allowReminders())) {
      setRemindErr(true);
      return;
    }
    updatePrefs({ reminders: { ...reminders, [k]: next } });
  };
  const [testing, setTesting] = useState(false);
  const [upBusy, setUpBusy] = useState(false);
  const [upMsg, setUpMsg] = useState<string | null>(null);
  const [models, setModels] = useState<string[] | null>(null);

  const saveAI = (patch: Partial<typeof ai>) => updateProfile({ ai: { ...profile.ai, ...patch } });

  async function runTest() {
    setTesting(true);
    setTest(null);
    try {
      const next = { ...ai, geminiKey: geminiKey.trim(), claudeKey: claudeKey.trim(), geminiModel: model.trim(), claudeModel: claudeModel.trim() };
      saveAI(next);
      const reply = await getProvider(next).generate({ system: 'Reply with JSON only.', prompt: 'Reply with {"ok": true}' });
      if (!reply.includes('ok')) throw new AIError('aierr.garbled');
      let detail = '';
      if (next.provider === 'gemini' && !next.geminiModel) {
        const { flash, lite } = await listGeminiModels(next.geminiKey);
        detail = flash[0]
          ? lite[0]
            ? tr('settings.usingBackup', { model: flash[0], backup: lite[0] })
            : tr('settings.using', { model: flash[0] })
          : '';
      }
      setTest({ ok: true, msg: `${tr('settings.works')}${detail}` });
    } catch (e) {
      setTest({ ok: false, msg: errorText(e, tr) });
    } finally {
      setTesting(false);
    }
  }

  async function showModels() {
    try {
      const { flash, lite } = await listGeminiModels(geminiKey.trim());
      setModels([...flash, ...lite]);
    } catch (e) {
      setTest({ ok: false, msg: errorText(e, tr) });
    }
  }

  const resetCard = (
    <Card style={{ gap: 8, marginTop: 12 }} key="reset">
      <Txt variant="title">{tr('reset.title')}</Txt>
      <Txt variant="small">{tr('reset.text')}</Txt>
      {resetDone ? <Banner text={tr('reset.done')} /> : null}
      <Button
        small
        kind={sureReset ? 'danger' : 'secondary'}
        icon="trash-outline"
        title={tr(sureReset ? 'reset.sure' : 'reset.button')}
        onPress={() => {
          if (!sureReset) return setSureReset(true);
          clearHistory();
          setSureReset(false);
          setResetDone(true);
        }}
        style={{ alignSelf: 'flex-start' }}
      />
    </Card>
  );

  const look = (
    <Card style={{ gap: 4 }} key="look">
      <Txt variant="title" style={{ marginBottom: 10 }}>
        {tr('settings.look')}
      </Txt>
      <Field label={tr('settings.language')}>
        <View style={{ gap: 8 }}>
          {[{ label: tr('settings.langAuto'), value: 'system' as const }, ...LANGUAGES].map((o) => (
            <Option key={o.value} title={o.label} on={(prefs.language ?? 'system') === o.value} onPress={() => updatePrefs({ language: o.value })} surface />
          ))}
        </View>
      </Field>
      <Field label={tr('settings.theme')}>
        <Segmented<ThemeMode>
          value={prefs.theme}
          onChange={(v) => updatePrefs({ theme: v })}
          options={[
            { label: tr('settings.auto'), value: 'system' },
            { label: tr('settings.light'), value: 'light' },
            { label: tr('settings.dark'), value: 'dark' },
          ]}
        />
      </Field>
      <Field label={tr('settings.haptics')} hint={tr('settings.hapticsHint')}>
        <Segmented
          value={prefs.haptics === false ? 'off' : 'on'}
          onChange={(v) => updatePrefs({ haptics: v === 'on' })}
          options={[
            { label: tr('common.on'), value: 'on' as const },
            { label: tr('common.off'), value: 'off' as const },
          ]}
        />
      </Field>
      {REMINDERS_SUPPORTED ? (
        <Field label={tr('settings.reminders')} hint={tr('settings.remindersHint')}>
          <View style={{ gap: 8 }}>
            {remindErr ? <Banner kind="error" text={tr('settings.remindersDenied')} /> : null}
            {(['leftovers', 'shopping', 'streak'] as const).map((k) => (
              <Option
                key={k}
                title={tr(`settings.remind.${k}` as 'settings.remind.leftovers')}
                text={tr(`settings.remind.${k}Text` as 'settings.remind.leftoversText')}
                on={!!reminders[k]}
                onPress={() => toggleReminder(k)}
              />
            ))}
          </View>
        </Field>
      ) : null}
      <Field label={tr('settings.accent')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {ACCENTS.map((a) => (
            <Pressable
              key={a.value}
              accessibilityLabel={a.name}
              onPress={() => {
                setCustom('');
                updatePrefs({ accent: a.value });
              }}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: a.value,
                borderWidth: prefs.accent === a.value ? 4 : 0,
                borderColor: t.ink,
              }}
            />
          ))}
        </View>
      </Field>
      <Field label={tr('settings.custom')} hint={tr('settings.customHint')}>
        <Input
          value={custom}
          onChangeText={(v) => {
            setCustom(v);
            if (isHex(v)) updatePrefs({ accent: v.trim() });
          }}
          placeholder="#ff7a00"
          autoCapitalize="none"
        />
      </Field>
    </Card>
  );

  const aiCard = (
    <Card style={{ gap: 4 }} key="ai">
      <Txt variant="title" style={{ marginBottom: 6 }}>
        {tr('settings.ai')}
      </Txt>
      <Txt variant="mute" style={{ marginBottom: 12 }}>
        {tr('settings.aiIntro')}
      </Txt>
      <Field label={tr('settings.which')}>
        <Segmented<AIProviderName>
          value={ai.provider}
          onChange={(v) => saveAI({ provider: v })}
          options={[
            { label: tr('settings.gemini'), value: 'gemini' },
            { label: tr('settings.claude'), value: 'claude' },
          ]}
        />
      </Field>
      {ai.provider === 'gemini' ? (
        <>
          <Field label={tr('settings.geminiKey')} hint={tr('settings.geminiHint')}>
            <Input
              value={geminiKey}
              onChangeText={setGeminiKey}
              onBlur={() => saveAI({ geminiKey: geminiKey.trim() })}
              placeholder="AIza…"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={geminiKey.length > 0 && !testing && test?.ok === true}
            />
          </Field>
          <Button small kind="secondary" icon="open-outline" title={tr('settings.getKey')} onPress={() => openUrl('https://aistudio.google.com/app/apikey')} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
          <Field label={tr('settings.model')} hint={tr('settings.modelHint')}>
            <Input value={model} onChangeText={setModel} onBlur={() => saveAI({ geminiModel: model.trim() })} placeholder={tr('settings.modelAuto')} autoCapitalize="none" />
          </Field>
          {models ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              {models.map((m) => (
                <Button
                  key={m}
                  small
                  kind="secondary"
                  title={m}
                  onPress={() => {
                    setModel(m);
                    saveAI({ geminiModel: m });
                  }}
                />
              ))}
            </View>
          ) : geminiKey ? (
            <Button small kind="ghost" title={tr('settings.showModels')} onPress={showModels} style={{ alignSelf: 'flex-start', marginBottom: 8 }} />
          ) : null}
        </>
      ) : (
        <>
          <Field label={tr('settings.claudeKey')} hint={tr('settings.claudeHint')}>
            <Input value={claudeKey} onChangeText={setClaudeKey} onBlur={() => saveAI({ claudeKey: claudeKey.trim() })} placeholder="sk-ant-…" autoCapitalize="none" autoCorrect={false} />
          </Field>
          <Field label={tr('settings.model')}>
            <Input value={claudeModel} onChangeText={setClaudeModel} onBlur={() => saveAI({ claudeModel: claudeModel.trim() })} autoCapitalize="none" />
          </Field>
        </>
      )}
      <Field label={tr('settings.recipeLang')} hint={tr('settings.recipeLangHint')}>
        <Input value={lang} onChangeText={setLang} onBlur={() => saveAI({ recipeLanguage: lang.trim() })} placeholder={tr('settings.recipeLangPh')} />
      </Field>
      <Field label={tr('settings.units')}>
        <Segmented
          value={ai.units}
          onChange={(v) => saveAI({ units: v })}
          options={[
            { label: tr('settings.metric'), value: 'metric' },
            { label: tr('settings.asWritten'), value: 'as-written' },
          ]}
        />
      </Field>
      {test ? <Banner kind={test.ok ? 'info' : 'error'} text={test.msg} /> : null}
      <Button title={tr('settings.test')} icon="flash-outline" loading={testing} onPress={runTest} />
    </Card>
  );

  return (
    <Screen edges={['top', 'bottom']} scroll={false}>
      <TopBar title={tr(section === 'look' ? 'me.look' : 'me.ai')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/me'))} />
      <SettingsScroll>
        {section === 'look'
          ? [
              look,
              resetCard,
              <View key="version" style={{ gap: 8, alignItems: 'center' }}>
                <Txt variant="small" style={{ textAlign: 'center' }}>
                  {tr('settings.version', { v: Constants.expoConfig?.version ?? '' })}
                </Txt>
                {Platform.OS === 'android' ? (
                  <Button
                    small
                    kind="secondary"
                    icon="refresh-outline"
                    title={tr('update.check')}
                    loading={upBusy}
                    onPress={async () => {
                      setUpBusy(true);
                      try {
                        const u = await checkForUpdate();
                        setUpMsg(u ? tr('update.available', { v: u.version }) : tr('update.upToDate'));
                        if (u) Linking.openURL(u.apkUrl);
                      } catch {
                        setUpMsg(tr('update.failed'));
                      } finally {
                        setUpBusy(false);
                      }
                    }}
                  />
                ) : null}
                {upMsg ? <Txt variant="small">{upMsg}</Txt> : null}
              </View>,
            ]
          : aiCard}
      </SettingsScroll>
    </Screen>
  );
}

function SettingsScroll({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 4, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export default withSection('me', Settings);
