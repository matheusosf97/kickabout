import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { PRIVACY_URL, TERMS_URL } from '../firebase';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { proActive, useMyPrefs } from '../data';
import { useI18n, type Key } from '../i18n';
import { proPrice, type ProReason } from '../pro';
import { Btn, Card, H1, H2, P, Row, brand, money, useColors, useToast } from '../ui';
import { defaultCurrency } from './GroupsScreen';

const BENEFITS: [string, Key, Key][] = [
  ['💸', 'proB1', 'proB1d'],
  ['📄', 'proB2', 'proB2d'],
  ['⚽', 'proB3', 'proB3d'],
  ['🌐', 'proB4', 'proB4d'],
];
const TITLES: Record<ProReason, Key> = {
  general: 'proTitle',
  groups: 'proWhyGroups',
  dunning: 'proWhyDunning',
  report: 'proWhyReport',
  translate: 'proWhyTranslate',
};

/** "Seja Pro": o que o Pro libera, preço e assinatura. Quem já é Pro vê o status. */
export function ProScreen({ uid, reason, onBack }: { uid: string; reason: ProReason; onBack: () => void }) {
  const { t, locale } = useI18n();
  const c = useColors();
  const ins = useSafeAreaInsets();
  const toast = useToast();
  const prefs = useMyPrefs(uid);
  const isPro = proActive(prefs.pro);
  const price = proPrice(defaultCurrency());
  const [plan, setPlan] = useState<'year' | 'month'>('year');
  const m = (n: number) => money(n, price.currency, locale);
  const saving = Math.round((1 - price.year / (price.month * 12)) * 100);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={{ backgroundColor: '#14213D', paddingTop: ins.top + 14, paddingBottom: 26, paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" onPress={onBack} style={{ paddingVertical: 6 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>‹ {t('back')}</Text>
        </Pressable>
        <Text style={{ color: brand.orange, fontWeight: '800', letterSpacing: 1, marginTop: 6 }}>KICKABOUT PRO</Text>
        <H1 color="#fff">{t(isPro ? 'proYouAre' : TITLES[reason])}</H1>
        <P style={{ color: '#ffffffc0' }}>{t('proSub')}</P>
      </View>
      <View style={{ padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Card>
          {BENEFITS.map(([icon, title, desc]) => (
            <Row key={title} style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 12, paddingVertical: 8 }}>
              <Text style={{ fontSize: 24 }}>{icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.ink, fontWeight: '800', fontSize: 16 }}>{t(title)}</Text>
                <P muted>{t(desc)}</P>
              </View>
            </Row>
          ))}
          <P muted style={{ marginTop: 6 }}>{t('proFreeStays')}</P>
        </Card>

        {isPro ? (
          <Card style={{ borderColor: c.ok, borderWidth: 1.5 }}>
            <H2>✓ {t('proActive')}</H2>
            <P muted>{prefs.pro?.source === 'admin' ? t('proByTeam') : prefs.pro?.until ? t('proUntil', { date: new Date(prefs.pro.until).toLocaleDateString(locale) }) : ''}</P>
          </Card>
        ) : (
          <Card>
            <H2>{t('proChoose')}</H2>
            {(['year', 'month'] as const).map((k) => {
              const on = plan === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={t(k === 'year' ? 'proYearly' : 'proMonthly')}
                  onPress={() => setPlan(k)}
                  style={{ marginTop: 10, borderRadius: 14, borderWidth: 2, borderColor: on ? brand.green : c.line, padding: 14, backgroundColor: on ? c.bg : c.card }}
                >
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ color: c.ink, fontWeight: '800', fontSize: 16 }}>{t(k === 'year' ? 'proYearly' : 'proMonthly')}</Text>
                    {k === 'year' && saving > 0 && (
                      <Text style={{ color: '#fff', backgroundColor: brand.orange, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, fontWeight: '800', fontSize: 12, overflow: 'hidden' }}>
                        -{saving}%
                      </Text>
                    )}
                  </Row>
                  <P>{k === 'year' ? t('proPerYear', { price: m(price.year), month: m(price.year / 12) }) : t('proPerMonth', { price: m(price.month) })}</P>
                </Pressable>
              );
            })}
            <Btn title={t('proSubscribe')} kind="accent" onPress={() => toast(t('proSoon'))} style={{ marginTop: 16 }} />
            <P muted style={{ marginTop: 10, fontSize: 12 }}>{t('proFine')}</P>
            <Row style={{ marginTop: 4 }}>
              <Btn small kind="ghost" title={t('terms')} onPress={() => Linking.openURL(TERMS_URL)} style={{ borderWidth: 0 }} />
              <Btn small kind="ghost" title={t('privacy')} onPress={() => Linking.openURL(PRIVACY_URL)} style={{ borderWidth: 0 }} />
            </Row>
          </Card>
        )}
      </View>
    </ScrollView>
  );
}
