import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import type { User } from 'firebase/auth';
import { recentClubs, searchClubsNearby, sendChallenge, useMyClubs } from '../clubs';
import { useI18n } from '../i18n';
import type { PublicClub } from '../types';
import { Avatar, Btn, Card, Chip, Field, H1, P, Row, Segmented, useColors, useToast } from '../ui';
import { recordText } from './ClubScreen';
import { WhenPicker } from './WhenPicker';

const RADII = [5, 10, 25, 50];
const NAVY = '#14213D';

/** Times abertos perto de mim; o capitão escolhe um e manda o desafio (amistoso). */
export function ExploreClubs({ user, fromCid, onBack }: { user: User; fromCid?: string | null; onBack: () => void }) {
  const { t } = useI18n();
  const c = useColors();
  const ins = useSafeAreaInsets();
  const myClubs = useMyClubs(user.uid);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [radius, setRadius] = useState(25);
  const [state, setState] = useState<'ask' | 'locating' | 'ok' | 'denied'>('ask');
  const [recent, setRecent] = useState<PublicClub[] | null>(null);
  const [near, setNear] = useState<{ key: string; list: PublicClub[] } | null>(null);
  const [sel, setSel] = useState<PublicClub | null>(null);

  const locate = useCallback(async () => {
    setState('locating');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('denied');
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
      setState('ok');
    } catch {
      setState('denied');
      setRecent(await recentClubs().catch(() => []));
    }
  }, []);
  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then((p) => {
        if (p.status === 'granted') locate();
      })
      .catch(() => {});
  }, [locate]);
  const key = pos ? `${pos.lat},${pos.lng},${radius}` : '';
  useEffect(() => {
    if (!pos) return;
    let alive = true;
    const k = `${pos.lat},${pos.lng},${radius}`;
    searchClubsNearby(pos.lat, pos.lng, radius)
      .then((r) => alive && setNear({ key: k, list: r }))
      .catch(() => alive && setNear({ key: k, list: [] }));
    return () => {
      alive = false;
    };
  }, [pos, radius]);
  const mineIds = new Set((myClubs ?? []).map((x) => x.id));
  const shown = (pos ? (near?.key === key ? near.list : null) : recent)?.filter((x) => !mineIds.has(x.id)) ?? null;

  if (sel) return <ChallengeForm user={user} target={sel} fromCid={fromCid} onBack={() => setSel(null)} onSent={onBack} />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={{ backgroundColor: NAVY, paddingTop: ins.top + 14, paddingBottom: 22, paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" onPress={onBack} style={{ paddingVertical: 6 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>‹ {t('back')}</Text>
        </Pressable>
        <H1 color="#fff">{t('clubsNearTitle')}</H1>
        <P style={{ color: '#ffffffc0' }}>{t('clubsNearHint')}</P>
      </View>
      <View style={{ padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        {(state === 'ask' || state === 'locating') && (
          <Card>
            <P>{t('locAsk')}</P>
            <Btn title={t('useMyLocation')} kind="accent" loading={state === 'locating'} onPress={locate} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
          </Card>
        )}
        {state === 'denied' && (
          <Card>
            <P muted>{t('locDenied')}</P>
          </Card>
        )}
        {state === 'ok' && (
          <Row style={{ marginBottom: 12, alignItems: 'center' }}>
            <Text style={{ color: c.mut, fontWeight: '600' }}>{t('radiusLabel')}</Text>
            {RADII.map((r) => (
              <Pressable
                key={r}
                accessibilityRole="button"
                accessibilityState={{ selected: radius === r }}
                onPress={() => setRadius(r)}
                style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: radius === r ? NAVY : c.card, borderWidth: 1, borderColor: radius === r ? NAVY : c.line }}
              >
                <Text style={{ color: radius === r ? '#fff' : c.ink, fontWeight: '700' }}>{r} km</Text>
              </Pressable>
            ))}
          </Row>
        )}
        {state === 'ok' && shown === null && <ActivityIndicator style={{ marginTop: 20 }} />}
        {shown?.length === 0 && (
          <Card>
            <P muted>{t('noClubsNear')}</P>
          </Card>
        )}
        {shown?.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={x.name} onPress={() => setSel(x)}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={x.name} size={46} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: c.ink, fontSize: 17, fontWeight: '800' }}>🛡️ {x.name}</Text>
                <P muted>
                  {[x.city, x.distanceKm !== undefined ? t('kmAway', { n: x.distanceKm < 10 ? x.distanceKm.toFixed(1) : Math.round(x.distanceKm) }) : ''].filter(Boolean).join(' · ')}
                </P>
                <P muted>{[t('formatLabel', { n: x.format }), x.memberCount === 1 ? t('members1') : t('members', { n: x.memberCount })].join(' · ')}</P>
              </View>
              <Chip label={recordText(x.record, t)} tone="mut" />
            </Card>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

function ChallengeForm({ user, target, fromCid, onBack, onSent }: { user: User; target: PublicClub; fromCid?: string | null; onBack: () => void; onSent: () => void }) {
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const ins = useSafeAreaInsets();
  const myClubs = useMyClubs(user.uid);
  const captainOf = (myClubs ?? []).filter((x) => x.captains.includes(user.uid));
  const [pick, setPick] = useState<string | null>(fromCid ?? null);
  const from = captainOf.find((x) => x.id === pick) ?? captainOf[0];
  const init = new Date();
  init.setDate(init.getDate() + 7);
  init.setHours(10, 0, 0, 0);
  const [when, setWhen] = useState(init);
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!from) return;
    setBusy(true);
    try {
      await sendChallenge(user.uid, from, { id: target.id, name: target.name }, { when: when.getTime(), place, note });
      toast(t('chSent'));
      onSent();
    } catch {
      toast(t('saveError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: NAVY, paddingTop: ins.top + 14, paddingBottom: 22, paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" onPress={onBack} style={{ paddingVertical: 6 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>‹ {t('clubsNearTitle')}</Text>
        </Pressable>
        <H1 color="#fff">🛡️ {target.name}</H1>
        <P style={{ color: '#ffffffc0' }}>{[target.city, t('formatLabel', { n: target.format }), recordText(target.record, t)].filter(Boolean).join(' · ')}</P>
      </View>
      <View style={{ padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        {!!target.about && (
          <Card>
            <P>{target.about}</P>
          </Card>
        )}
        <Card>
          {myClubs === null ? (
            <ActivityIndicator />
          ) : !from ? (
            <P muted>{t('needCaptain')}</P>
          ) : (
            <>
              <Text style={{ color: c.ink, fontWeight: '800', fontSize: 18 }}>⚔️ {t('challengeTitle', { a: from.name, b: target.name })}</Text>
              {captainOf.length > 1 && (
                <View style={{ marginTop: 10 }}>
                  <P muted>{t('challengeAs')}</P>
                  <Segmented value={from.id} options={captainOf.map((x) => ({ v: x.id, label: x.name }))} onChange={setPick} />
                </View>
              )}
              <WhenPicker value={when} onChange={setWhen} />
              <Field label={t('location')} value={place} onChangeText={setPlace} maxLength={120} placeholder={from.city} />
              <Field label={t('chNote')} placeholder={t('chNotePh')} value={note} onChangeText={setNote} maxLength={300} multiline style={{ minHeight: 60, paddingTop: 10 }} />
              <Btn kind="accent" title={t('sendChallenge')} loading={busy} onPress={send} style={{ marginTop: 14 }} />
            </>
          )}
        </Card>
      </View>
    </ScrollView>
  );
}
