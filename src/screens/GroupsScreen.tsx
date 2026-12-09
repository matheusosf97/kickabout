import { getLocales } from 'expo-localization';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { User } from 'firebase/auth';
import { createGroup, joinGroup, proActive, useMyGroups, useMyPrefs, useProEnforced } from '../data';
import { useOpenPro } from '../pro';
import { joinClub } from '../clubs';
import { ClubsSection } from './ClubsSection';
import { useI18n } from '../i18n';
import { Avatar, Btn, Card, Field, H1, H2, P, Row, useColors, useToast, brand } from '../ui';
import { FormatPicker } from './common';

// moeda de onde a pessoa mora. O fuso horário vem primeiro: quem usa o app em português morando na
// Austrália tem o idioma pt-BR, mas o fuso Australia/Sydney (então AUD, não real).
const REGION_CURRENCY: Record<string, string> = {
  BR: 'BRL', AU: 'AUD', US: 'USD', GB: 'GBP', IE: 'EUR', PT: 'EUR', ES: 'EUR', FR: 'EUR', DE: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR',
  AR: 'ARS', MX: 'MXN', CL: 'CLP', CO: 'COP', PE: 'PEN', UY: 'UYU', PY: 'PYG', BO: 'BOB', CA: 'CAD', NZ: 'NZD', JP: 'JPY', CH: 'CHF', ZA: 'ZAR',
};
const TZ_REGION: [RegExp, string][] = [
  [/^Australia\//, 'AU'],
  [/^Pacific\/(Auckland|Chatham)$/, 'NZ'],
  [/^America\/(Sao_Paulo|Fortaleza|Recife|Bahia|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Maceio|Santarem|Noronha|Eirunepe)$/, 'BR'],
  [/^Europe\/London$/, 'GB'],
  [/^Europe\/Dublin$/, 'IE'],
  [/^(Europe\/Lisbon|Atlantic\/(Madeira|Azores))$/, 'PT'],
  [/^(Europe\/Madrid|Atlantic\/Canary)$/, 'ES'],
  [/^Europe\/(Paris|Berlin|Rome|Amsterdam|Brussels|Vienna)$/, 'FR'],
  [/^Europe\/Zurich$/, 'CH'],
  [/^America\/(Argentina\/.*|Buenos_Aires)$/, 'AR'],
  [/^America\/Montevideo$/, 'UY'],
  [/^America\/Santiago$/, 'CL'],
  [/^America\/Bogota$/, 'CO'],
  [/^America\/Lima$/, 'PE'],
  [/^America\/Asuncion$/, 'PY'],
  [/^America\/La_Paz$/, 'BO'],
  [/^America\/(Mexico_City|Cancun|Monterrey|Tijuana|Merida|Chihuahua|Hermosillo|Mazatlan)$/, 'MX'],
  [/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina)$/, 'CA'],
  [/^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Indiana\/.*|Kentucky\/.*)|Pacific\/Honolulu)$/, 'US'],
  [/^Asia\/Tokyo$/, 'JP'],
  [/^Africa\/Johannesburg$/, 'ZA'],
];
export function defaultCurrency() {
  let tz = '';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {}
  const byTz = TZ_REGION.find(([re]) => re.test(tz))?.[1];
  if (byTz) return REGION_CURRENCY[byTz];
  const l = getLocales()[0];
  return l?.currencyCode || REGION_CURRENCY[(l?.regionCode || '').toUpperCase()] || 'USD';
}

export function GroupsScreen({
  user,
  onOpen,
  onAccount,
  onExplore,
  onOpenClub,
  onExploreClubs,
}: {
  user: User;
  onOpen: (gid: string) => void;
  onAccount: () => void;
  onExplore: () => void;
  onOpenClub: (cid: string) => void;
  onExploreClubs: () => void;
}) {
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const ins = useSafeAreaInsets();
  const groups = useMyGroups(user.uid);
  const prefs = useMyPrefs(user.uid);
  const openPro = useOpenPro();
  const enforced = useProEnforced();
  // plano grátis: organiza 1 grupo (participar de outros é sempre livre)
  const ownsOne = (groups ?? []).some((g) => g.ownerId === user.uid) || (prefs.ownedGroups ?? 0) >= 1;
  const startCreate = () => (enforced && ownsOne && !proActive(prefs.pro) ? openPro('groups') : setMode('create'));
  const [mode, setMode] = useState<'none' | 'create' | 'join'>('none');
  const [code, setCode] = useState('');
  const [f, setF] = useState({ name: '', location: '', payInfo: '', currency: defaultCurrency(), price: '', spots: '14', format: 7 });
  const [busy, setBusy] = useState(false);
  const myName = user.displayName || user.email?.split('@')[0] || 'Player';

  const doCreate = async () => {
    setBusy(true);
    try {
      const gid = await createGroup(user.uid, myName, {
        name: f.name.trim(),
        location: f.location.trim(),
        payInfo: f.payInfo.trim(),
        currency: f.currency.trim().toUpperCase() || 'AUD',
        price: Number(f.price.replace(',', '.')) || 0,
        spots: Number(f.spots) || 14,
        format: f.format,
      });
      setMode('none');
      onOpen(gid);
    } catch {
      toast(t('saveError'));
    } finally {
      setBusy(false);
    }
  };
  const doJoin = async () => {
    setBusy(true);
    try {
      const gid = await joinGroup(user.uid, myName, code);
      const cid = gid ? null : await joinClub(user.uid, myName, code);
      if (cid) {
        setMode('none');
        onOpenClub(cid);
      } else if (!gid) toast(t('codeNotFound'));
      else {
        setMode('none');
        onOpen(gid);
      }
    } catch {
      toast(t('codeNotFound'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: c.bg, paddingTop: ins.top + 14, paddingBottom: 4, paddingHorizontal: 20 }}>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <Row style={{ gap: 8, flexWrap: 'nowrap' }}>
            <Image source={require('../../assets/logo.png')} style={{ width: 30, height: 30, borderRadius: 8 }} accessibilityIgnoresInvertColors />
            <Text style={{ color: c.ink, fontWeight: '800', fontSize: 17 }}>{t('appName')}</Text>
          </Row>
          <Pressable accessibilityRole="button" accessibilityLabel={t('myAccount')} onPress={onAccount} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: brand.green, fontWeight: '700' }}>{t('myAccount')}</Text>
            <Avatar name={myName} size={32} />
          </Pressable>
        </Row>
        <View style={{ marginTop: 14 }}>
          <H1>{t('myGroups')}</H1>
        </View>
      </View>
      <View style={{ padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        {groups === null ? null : groups.length === 0 && mode === 'none' ? (
          <Card>
            <P muted>{t('noGroups')}</P>
          </Card>
        ) : (
          groups.map((g) => (
            <Pressable key={g.id} onPress={() => onOpen(g.id)}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar name={g.name} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.ink, fontSize: 18, fontWeight: '800' }}>{g.name}</Text>
                  {!!g.location && <P muted>📍 {g.location}</P>}
                  <P muted>{t('members', { n: g.members.length })}</P>
                </View>
                <Text style={{ color: c.mut, fontSize: 22 }}>›</Text>
              </Card>
            </Pressable>
          ))
        )}

        {mode === 'none' && (
          <Row style={{ marginBottom: 20 }}>
            <Btn title={t('createGroup')} kind="accent" onPress={startCreate} style={{ flexGrow: 1 }} />
            <Btn title={t('joinGroup')} kind="ghost" onPress={() => setMode('join')} style={{ flexGrow: 1 }} />
            <Btn title={t('exploreGroups')} kind="ghost" onPress={onExplore} style={{ flexGrow: 1, flexBasis: '100%' }} />
          </Row>
        )}

        {mode === 'join' && (
          <Card>
            <H2>{t('joinGroup')}</H2>
            <Field label={t('inviteCode')} value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" maxLength={6} placeholder="ABC123" />
            <Row style={{ marginTop: 14 }}>
              <Btn title={t('join')} onPress={doJoin} loading={busy} disabled={code.trim().length < 6} />
              <Btn title={t('cancel')} kind="ghost" onPress={() => setMode('none')} />
            </Row>
          </Card>
        )}

        {mode === 'create' && (
          <Card>
            <H2>{t('createGroup')}</H2>
            <Field label={t('groupName')} value={f.name} onChangeText={(v) => setF({ ...f, name: v })} maxLength={60} />
            <FormatPicker value={f.format} onChange={(n) => setF({ ...f, format: n, spots: String(n * 2) })} />
            <P muted style={{ marginTop: 8 }}>{t('createLaterHint')}</P>
            <Row style={{ marginTop: 14 }}>
              <Btn title={t('create')} kind="accent" onPress={doCreate} loading={busy} disabled={!f.name.trim()} />
              <Btn title={t('cancel')} kind="ghost" onPress={() => setMode('none')} />
            </Row>
          </Card>
        )}

        {mode === 'none' && <ClubsSection user={user} onOpen={onOpenClub} onExplore={onExploreClubs} />}
      </View>
    </ScrollView>
  );
}
