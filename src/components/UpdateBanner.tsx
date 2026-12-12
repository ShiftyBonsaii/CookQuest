import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { checkForUpdate, type UpdateInfo } from '../lib/update';
import { useT } from '../lib/i18n';
import { Banner, Button, Txt } from './ui';

/** "Update available" on the Recipes screen, checked once each time the app opens. */
export function UpdateBanner() {
  const tr = useT();
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [hidden, setHidden] = useState(false);
  const [more, setMore] = useState(false);
  useEffect(() => {
    checkForUpdate().then(setInfo).catch(() => {});
  }, []);
  if (!info || hidden) return null;
  return (
    <Banner
      text={tr('update.available', { v: info.version })}
      action={
        <View style={{ gap: 8 }}>
          {more ? info.notes.slice(0, 8).map((n, i) => <Txt key={i} variant="small">· {n}</Txt>) : null}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button small icon="download-outline" title={tr('update.get')} onPress={() => Linking.openURL(info.apkUrl)} />
            {info.notes.length && !more ? <Button small kind="secondary" title={tr('update.whatsNew')} onPress={() => setMore(true)} /> : null}
            <Button small kind="ghost" title={tr('update.later')} onPress={() => setHidden(true)} />
          </View>
          <Txt variant="small">{tr('update.how')}</Txt>
        </View>
      }
    />
  );
}
