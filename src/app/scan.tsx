import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import React, { useRef } from 'react';
import { View } from 'react-native';
import { Button, Screen, TopBar, Txt } from '../components/ui';
import { useT } from '../lib/i18n';
import { useTheme, withSection } from '../lib/theme';

/** Point the camera at a barcode; opens the product form with it filled in. */
function ScanScreen() {
  const t = useTheme();
  const tr = useT();
  const [permission, requestPermission] = useCameraPermissions();
  const done = useRef(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/stash'));

  return (
    <Screen edges={['top', 'bottom']} scroll={false}>
      <TopBar title={tr('product.scan')} onBack={back} />
      {!permission ? null : !permission.granted ? (
        <View style={{ padding: 18, gap: 12 }}>
          <Txt>{tr('scan.needCamera')}</Txt>
          <Button icon="camera-outline" title={tr('scan.allow')} onPress={requestPermission} />
          <Button kind="ghost" title={tr('product.addByHand')} onPress={() => router.replace('/product')} />
        </View>
      ) : (
        <View style={{ flex: 1, padding: 18, gap: 12 }}>
          <View style={{ flex: 1, borderRadius: 20, overflow: 'hidden', backgroundColor: '#000' }}>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
              onBarcodeScanned={(r) => {
                if (done.current || !r.data) return;
                done.current = true;
                router.replace({ pathname: '/product', params: { barcode: r.data } });
              }}
            />
            <View
              pointerEvents="none"
              style={{ position: 'absolute', left: '12%', right: '12%', top: '38%', height: '24%', borderWidth: 3, borderColor: t.acc, borderRadius: 16 }}
            />
          </View>
          <Txt variant="mute" style={{ textAlign: 'center' }}>
            {tr('scan.hint')}
          </Txt>
          <Button kind="ghost" title={tr('product.addByHand')} onPress={() => router.replace('/product')} />
        </View>
      )}
    </Screen>
  );
}

export default withSection('stash', ScanScreen);
