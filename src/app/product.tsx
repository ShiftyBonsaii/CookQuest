import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { Banner, Button, Chip, Field, Input, Screen, TopBar, Txt } from '../components/ui';
import { lookupBarcode } from '../lib/foodfacts';
import { useT } from '../lib/i18n';
import { parseAmount } from '../lib/quantities';
import { AISLES, normAisle, type Aisle } from '../lib/stash';
import { newId, useStore } from '../lib/store';
import { withSection } from '../lib/theme';

/** Add or edit one of "My products". Opened with ?barcode= after a scan. */
function ProductScreen() {
  const tr = useT();
  const { id, barcode } = useLocalSearchParams<{ id?: string; barcode?: string }>();
  const { products, putProduct, removeProduct } = useStore();
  const existing = id ? products.find((p) => p.id === id) : barcode ? products.find((p) => p.barcode === barcode) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [amount, setAmount] = useState(existing?.amount != null ? String(existing.amount) : '');
  const [unit, setUnit] = useState(existing?.unit ?? 'g');
  const [aisle, setAisle] = useState<Aisle>(normAisle(existing?.aisle ?? 'pantry'));
  const [kcal, setKcal] = useState(existing?.nutrition ? String(existing.nutrition.kcal) : '');
  const [protein, setProtein] = useState(existing?.nutrition ? String(existing.nutrition.protein) : '');
  const [carbs, setCarbs] = useState(existing?.nutrition ? String(existing.nutrition.carbs) : '');
  const [fat, setFat] = useState(existing?.nutrition ? String(existing.nutrition.fat) : '');
  const [imageUrl, setImageUrl] = useState(existing?.imageUrl ?? null);
  const [code] = useState(existing?.barcode ?? barcode ?? null);
  const [status, setStatus] = useState<{ text: string; kind: 'info' | 'error' } | null>(
    existing && barcode ? { text: tr('product.alreadySaved'), kind: 'info' } : null,
  );
  const [looking, setLooking] = useState(false);

  // Fresh scan: fill the form from Open Food Facts.
  useEffect(() => {
    if (!barcode || existing) return;
    let gone = false;
    setLooking(true);
    lookupBarcode(barcode)
      .then((p) => {
        if (gone) return;
        if (!p || !p.name) {
          setStatus({ text: tr('product.notFound'), kind: 'info' });
          return;
        }
        setName(p.name);
        setBrand(p.brand);
        if (p.amount != null) setAmount(String(p.amount));
        if (p.unit) setUnit(p.unit);
        setAisle(p.aisle);
        if (p.nutrition) {
          setKcal(String(p.nutrition.kcal));
          setProtein(String(p.nutrition.protein));
          setCarbs(String(p.nutrition.carbs));
          setFat(String(p.nutrition.fat));
        }
        setImageUrl(p.imageUrl);
        setStatus({ text: tr('product.found'), kind: 'info' });
      })
      .catch(() => !gone && setStatus({ text: tr('product.lookupFailed'), kind: 'error' }))
      .finally(() => !gone && setLooking(false));
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barcode]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/stash'));
  const num = (s: string) => {
    const n = parseAmount(s);
    return n != null && n >= 0 ? n : null;
  };

  const save = () => {
    if (!name.trim()) return setStatus({ text: tr('product.needName'), kind: 'error' });
    putProduct({
      id: existing?.id ?? newId(),
      updatedAt: Date.now(),
      name: name.trim(),
      brand: brand.trim(),
      amount: num(amount),
      unit: unit.trim(),
      barcode: code,
      aisle,
      nutrition: num(kcal) != null ? { kcal: num(kcal)!, protein: num(protein) ?? 0, carbs: num(carbs) ?? 0, fat: num(fat) ?? 0 } : null,
      imageUrl,
    });
    back();
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={existing ? tr('product.edit') : tr('product.new')} onBack={back} />
      <View style={{ gap: 14 }}>
        {looking ? <Banner text={tr('product.looking')} /> : status ? <Banner text={status.text} kind={status.kind} /> : null}
        {imageUrl ? <Image source={{ uri: imageUrl }} style={{ width: 96, height: 96, borderRadius: 14, alignSelf: 'center' }} resizeMode="contain" /> : null}
        <Field label={tr('product.name')}>
          <Input value={name} onChangeText={setName} placeholder={tr('product.namePh')} />
        </Field>
        <Field label={tr('product.brand')}>
          <Input value={brand} onChangeText={setBrand} />
        </Field>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Field label={tr('product.size')}>
              <Input value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="500" />
            </Field>
          </View>
          <View style={{ flex: 1 }}>
            <Field label={tr('product.unit')}>
              <Input value={unit} onChangeText={setUnit} placeholder="g" autoCapitalize="none" />
            </Field>
          </View>
        </View>
        <Field label={tr('product.aisle')}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {AISLES.map((a) => (
              <Chip key={a} small label={tr(`aisle.${a}`)} active={aisle === a} onPress={() => setAisle(a)} />
            ))}
          </View>
        </Field>
        <Txt variant="label">{tr('product.per100')}</Txt>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[
            ['kcal', kcal, setKcal],
            [tr('product.protein'), protein, setProtein],
            [tr('product.carbs'), carbs, setCarbs],
            [tr('product.fat'), fat, setFat],
          ].map(([label, value, set]) => (
            <View key={label as string} style={{ flex: 1, gap: 4 }}>
              <Txt variant="small">{label as string}</Txt>
              <Input value={value as string} onChangeText={set as (s: string) => void} keyboardType="decimal-pad" />
            </View>
          ))}
        </View>
        {code ? <Txt variant="small">{tr('product.barcode', { code })}</Txt> : null}
        <Button icon="checkmark" title={tr('common.save')} onPress={save} />
        {existing ? (
          <Button
            kind="ghost"
            small
            icon="trash-outline"
            title={tr('product.delete')}
            onPress={() => {
              removeProduct(existing.id);
              back();
            }}
            style={{ alignSelf: 'flex-start' }}
          />
        ) : null}
      </View>
    </Screen>
  );
}

export default withSection('stash', ProductScreen);
