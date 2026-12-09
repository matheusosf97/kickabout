import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import type { User } from 'firebase/auth';
import { cancelJoinRequest, joinOpenGroup, myJoinRequest, recentPublicGroups, requestJoin, searchNearby, useMyGroups, useMyPrefs } from '../data';
import { useI18n } from '../i18n';
import type { JoinRequest, PublicGroup } from '../types';
import { Avatar, Btn, Card, Chip, Field, H1, P, Row, money, useColors, useToast, brand } from '../ui';

const RADII = [5, 10, 25, 50];

/** Grupos abertos perto de mim: entrar direto (entrada livre) ou pedir para entrar (com aprovação). */
export function ExploreScreen({ user, onBack, onOpen }: { user: User; onBack: () => void; onOpen: (gid: string) => void }) {
  const { t, locale } = useI18n();
  const c = useColors();
  const ins = useSafeAreaInsets();
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [radius, setRadius] = useState(10);
  const [list, setList] = useState<PublicGroup[] | null>(null);
  const [state, setState] = useState<'ask' | 'locating' | 'ok' | 'denied'>('ask');
  const [sel, setSel] = useState<PublicGroup | null>(null);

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
      setList(await recentPublicGroups().catch(() => []));
    }
  }, []);

  // se a permissão já foi dada antes, busca direto
  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then((p) => {
        if (p.status === 'granted') locate();
      })
      .catch(() => {});
  }, [locate]);

  // resultado guardado junto com a busca que o gerou (troca de raio mostra "carregando" sem setState no efeito)
  const key = pos ? `${pos.lat},${pos.lng},${radius}` : '';
  const [near, setNear] = useState<{ key: string; list: PublicGroup[] } | null>(null);
  useEffect(() => {
    if (!pos) return;
    let alive = true;
    const k = `${pos.lat},${pos.lng},${radius}`;
    searchNearby(pos.lat, pos.lng, radius)
      .then((r) => alive && setNear({ key: k, list: r }))
      .catch(() => alive && setNear({ key: k, list: [] }));
    return () => {
      alive = false;
    };
  }, [pos, radius]);
  const shown = pos ? (near?.key === key ? near.list : null) : list;

  if (sel) return <GroupPreview user={user} g={sel} onBack={() => setSel(null)} onOpen={onOpen} />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={{ backgroundColor: brand.green, paddingTop: ins.top + 14, paddingBottom: 22, paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" onPress={onBack} style={{ paddingVertical: 6 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>‹ {t('myGroups')}</Text>
        </Pressable>
        <H1 color="#fff">{t('exploreTitle')}</H1>
        <P style={{ color: '#ffffffc0' }}>{t('exploreHint')}</P>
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
            <Btn small kind="ghost" title={t('useMyLocation')} onPress={locate} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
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
                style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: radius === r ? brand.green : c.card, borderWidth: 1, borderColor: radius === r ? brand.green : c.line }}
              >
                <Text style={{ color: radius === r ? '#fff' : c.ink, fontWeight: '700' }}>{r} km</Text>
              </Pressable>
            ))}
          </Row>
        )}
        {state !== 'ask' && shown === null && state !== 'locating' && <ActivityIndicator style={{ marginTop: 20 }} />}
        {shown?.length === 0 && (
          <Card>
            <P muted>{t('noNearby')}</P>
          </Card>
        )}
        {shown?.map((g) => (
          <Pressable key={g.id} accessibilityRole="button" accessibilityLabel={g.name} onPress={() => setSel(g)}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={g.name} size={46} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: c.ink, fontSize: 17, fontWeight: '800' }}>{g.name}</Text>
                {!!g.location && (
                  <P muted>
                    📍 {g.location}
                    {g.distanceKm !== undefined ? ` · ${t('kmAway', { n: g.distanceKm < 10 ? g.distanceKm.toFixed(1) : Math.round(g.distanceKm) })}` : ''}
                  </P>
                )}
                <P muted>{summary(g, t, locale)}</P>
              </View>
              <Chip label={g.joinMode === 'open' ? t('joinFree') : t('joinApproval')} tone={g.joinMode === 'open' ? 'ok' : 'mut'} />
            </Card>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

type T = ReturnType<typeof useI18n>['t'];

function summary(g: PublicGroup, t: T, locale: string) {
  return [g.memberCount === 1 ? t('members1') : t('members', { n: g.memberCount }), g.format ? t('playersFormat', { n: g.format }) : '', g.price ? t('pricePerGame', { price: money(g.price, g.currency, locale) }) : '']
    .filter(Boolean)
    .join(' · ');
}

function nextGame(g: PublicGroup, locale: string) {
  if (!g.nextAt || g.nextAt < Date.now()) return null;
  // no horário de quem está vendo (o fuso do próprio celular)
  return new Date(g.nextAt).toLocaleString(locale, { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function GroupPreview({ user, g, onBack, onOpen }: { user: User; g: PublicGroup; onBack: () => void; onOpen: (gid: string) => void }) {
  const { t, locale } = useI18n();
  const c = useColors();
  const toast = useToast();
  const ins = useSafeAreaInsets();
  const groups = useMyGroups(user.uid);
  const prefs = useMyPrefs(user.uid);
  const [req, setReq] = useState<JoinRequest | null | undefined>(undefined);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const member = !!groups?.some((x) => x.id === g.id);
  const name = (prefs.name || user.displayName || user.email?.split('@')[0] || '').slice(0, 30);
  const when = nextGame(g, locale);

  useEffect(() => {
    myJoinRequest(user.uid, g.id).then(setReq);
  }, [user.uid, g.id]);

  const join = async () => {
    setBusy(true);
    try {
      await joinOpenGroup(user.uid, name, g.id);
      onOpen(g.id);
    } catch {
      toast(t('saveError'));
    } finally {
      setBusy(false);
    }
  };
  const ask = async () => {
    setBusy(true);
    try {
      await requestJoin(user.uid, name, g.id, note);
      setReq(await myJoinRequest(user.uid, g.id));
      toast(t('requestSent'));
    } catch {
      toast(t('saveError'));
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    setBusy(true);
    await cancelJoinRequest(user.uid, g.id).catch(() => {});
    setReq(null);
    setBusy(false);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <View style={{ backgroundColor: brand.green, paddingTop: ins.top + 14, paddingBottom: 22, paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" onPress={onBack} style={{ paddingVertical: 6 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>‹ {t('exploreTitle')}</Text>
        </Pressable>
        <H1 color="#fff">{g.name}</H1>
        {!!g.location && <P style={{ color: '#ffffffc0' }}>📍 {g.location}</P>}
      </View>
      <View style={{ padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Card>
          {!!g.about && <P style={{ marginBottom: 8 }}>{g.about}</P>}
          <P muted>{summary(g, t, locale)}</P>
          {!!when && <P style={{ marginTop: 6, fontWeight: '700' }}>{t('nextGameAt', { date: when })}</P>}
          <View style={{ marginTop: 10, alignSelf: 'flex-start' }}>
            <Chip label={g.joinMode === 'open' ? t('joinFree') : t('joinApproval')} tone={g.joinMode === 'open' ? 'ok' : 'mut'} />
          </View>
        </Card>
        <Card>
          {member ? (
            <Btn title={t('openGroupBtn')} kind="accent" onPress={() => onOpen(g.id)} />
          ) : g.joinMode === 'open' ? (
            <Btn title={t('join')} kind="accent" loading={busy} onPress={join} />
          ) : req === undefined ? (
            <ActivityIndicator />
          ) : req?.status === 'pending' ? (
            <>
              <P style={{ fontWeight: '700' }}>{t('requestSent')}</P>
              <Btn kind="ghost" title={t('cancelRequest')} loading={busy} onPress={cancel} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
            </>
          ) : (
            <>
              <Field label={t('requestNote')} value={note} onChangeText={setNote} maxLength={200} multiline />
              <Btn title={t('askToJoin')} kind="accent" loading={busy} onPress={ask} style={{ marginTop: 12 }} />
            </>
          )}
        </Card>
      </View>
    </ScrollView>
  );
}
