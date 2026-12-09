import React, { useState } from 'react';
import { Image, Linking, Modal, Platform, ScrollView, Switch, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { createGame, deleteGame, reviewPayment, setGoing, uploadReceipt, useRsvps } from '../data';
import { useI18n } from '../i18n';
import type { Game, Rsvp } from '../types';
import { teamLabel } from '../teams';
import { posLabel } from './PlayerFields';
import { Avatar, Btn, Card, Field, H2, P, Row, Segmented, money, useColors, useToast, brand } from '../ui';
import { share } from '../price';
import { FormatPicker, GameChips, Pitch, StatusChip, statusTone } from './common';
import { startOfToday, useG } from './GroupScreen';

export function GameTab() {
  const g = useG();
  const { t, locale, lang } = useI18n();
  const c = useColors();
  const toast = useToast();
  const game = g.games.find((x) => x.id === g.selId) ?? null;
  const rsvps = useRsvps(g.gid, game?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<Rsvp | null>(null);
  const [sureDel, setSureDel] = useState(false);

  const cur = game ? g.group.currency : '';
  const going = Object.values(rsvps).filter((r) => r.going).sort((a, b) => a.at - b.at);
  const unlimited = game?.spots === 0; // 0 = sem limite de vagas
  const cap = unlimited ? Infinity : (game?.spots ?? 14);
  const inList = going.slice(0, cap);
  const wait = going.slice(cap);
  const mine = rsvps[g.me];
  const isPast = game ? game.when < startOfToday() : false;
  const free = !!game && !(game.price > 0);
  const each = game ? share(game, inList.length) : 0;

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) toast(ok);
    } catch {
      toast(t('saveError'));
    } finally {
      setBusy(false);
    }
  };

  const pickReceipt = async () => {
    if (!game) return;
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    toast(t('uploading'));
    setBusy(true);
    try {
      await uploadReceipt(g.gid, game.id, g.me, a.uri, a.mimeType || 'image/jpeg');
      toast(t('receiptSent'));
    } catch {
      toast(t('uploadFailed'));
    } finally {
      setBusy(false);
    }
  };

  const copyPay = async () => {
    await Clipboard.setStringAsync(g.group.payInfo);
    toast(t('copied'));
  };

  const row = (r: Rsvp, i: number) => (
    <View key={r.uid} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line, gap: 8 }}>
      <Row>
        <Avatar name={g.nameOf(r.uid)} />
        <Text style={{ flex: 1, color: c.ink, fontWeight: '600', fontSize: 16 }}>
          {i + 1}. {g.nameOf(r.uid)}
          {r.uid === g.me ? ` (${t('you')})` : ''}
          {g.members[r.uid]?.team || g.members[r.uid]?.pos ? (
            <Text style={{ color: c.mut, fontWeight: '400', fontSize: 13 }}>
              {'\n'}
              {[posLabel(g.members[r.uid]?.pos, t), teamLabel(g.members[r.uid]?.team, lang)].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </Text>
        {!free && <StatusChip s={r.status} />}
      </Row>
      {g.isAdmin && !free && (
        <Row style={{ paddingLeft: 44 }}>
          {!!r.receiptUrl && <Btn small kind="ghost" title={t('seeReceipt')} onPress={() => setViewing(r)} />}
          {r.status !== 'paid' ? (
            <Btn small title={r.receiptUrl ? t('approve') : t('paidCash')} onPress={() => run(() => reviewPayment(g.gid, game!.id, r.uid, 'paid', g.me))} />
          ) : (
            <Btn small kind="ghost" title={t('undo')} onPress={() => run(() => reviewPayment(g.gid, game!.id, r.uid, r.receiptUrl ? 'review' : 'pending', g.me))} />
          )}
          {r.status === 'review' && <Btn small kind="danger" title={t('reject')} onPress={() => run(() => reviewPayment(g.gid, game!.id, r.uid, 'rejected', g.me))} />}
        </Row>
      )}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <GameChips />

      {!game ? (
        <Card>
          <H2>{t('noGame')}</H2>
          <P muted>{g.isAdmin ? t('noGameAdmin') : t('noGamePlayer')}</P>
        </Card>
      ) : (
        <>
          <Pitch players={inList} spots={unlimited ? Math.max(inList.length, (game.format ?? 7) * 2) : cap} free={free} />
          <Row style={{ marginVertical: 14, flexWrap: 'nowrap', gap: 14 }}>
            <View style={{ backgroundColor: brand.orange, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 34, fontWeight: '800', lineHeight: 38 }}>{new Date(game.when).getDate()}</Text>
              <Text style={{ color: '#fff', fontWeight: '700' }}>{new Date(game.when).toLocaleDateString(locale, { month: 'short' })}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.ink, fontSize: 22, fontWeight: '800' }}>
                {new Date(game.when).toLocaleDateString(locale, { weekday: 'long' })}, {new Date(game.when).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
              </Text>
              <VenueTime when={game.when} tz={g.group.timeZone} />
              <P muted>
                {free ? t('free') : game.split ? t('eachPrice', { price: money(each, cur, locale) }) : money(game.price, cur, locale)} · {t('confirmed')} {unlimited ? `${inList.length} · ${t('noLimit')}` : `${inList.length}/${cap}`}
                {free ? '' : ` · ${t('paidCount')} ${going.filter((r) => r.status === 'paid').length}`}
                {wait.length ? ` · ${t('waitlist')} ${wait.length}` : ''}
              </P>
              {!free && game.split && (
                <P muted>💰 {t('splitLine', { total: money(game.price, cur, locale), n: Math.max(1, inList.length), each: money(each, cur, locale) })}</P>
              )}
              {!!game.format && <P muted>🥅 {t('formatLabel', { n: game.format })}</P>}
              {!!game.place && <P muted>📍 {game.place}</P>}
              {!!game.notes && <P muted>{game.notes}</P>}
            </View>
          </Row>

          {isPast ? (
            <Card>
              <P muted>{t('pastGame')}</P>
            </Card>
          ) : !mine?.going ? (
            <Card>
              <H2>{t('areYouPlaying')}</H2>
              <P muted>{t('confirmToSecure')}</P>
              <Row style={{ marginTop: 12 }}>
                <Btn title={t('imIn')} kind="accent" loading={busy} onPress={() => run(() => setGoing(g.gid, game.id, g.me, true, mine))} />
                {!mine && <Btn title={t('imOut')} kind="ghost" onPress={() => run(() => setGoing(g.gid, game.id, g.me, false, mine))} />}
              </Row>
              {mine && !mine.going && <P muted style={{ marginTop: 8 }}>{t('markedOut')}</P>}
            </Card>
          ) : (
            <Card style={{ borderColor: free ? c.ok : c[statusTone(mine.status)], borderWidth: 1.5 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <H2>{wait.find((w) => w.uid === g.me) ? t('youWaiting') : t('youIn')}</H2>
                {!free && <StatusChip s={mine.status} />}
              </Row>
              <P>
                {free
                  ? t('msgFree')
                  : mine.status === 'paid'
                  ? t('msgPaid')
                  : mine.status === 'review'
                    ? t('msgReview')
                    : mine.status === 'rejected'
                      ? t('msgRejected')
                      : t('msgPending', { price: money(each, cur, locale) })}
              </P>
              {!free && game.split && mine.status !== 'paid' && <P muted style={{ marginTop: 6 }}>{t('splitNote')}</P>}
              {!free && mine.status !== 'paid' && !!g.group.payInfo && (
                <View style={{ backgroundColor: c.bg, borderRadius: 12, padding: 12, marginTop: 10, gap: 8 }}>
                  <P muted>{t('payTo')}</P>
                  <Text selectable style={{ color: c.ink, fontSize: 16, fontWeight: '600' }}>
                    {g.group.payInfo}
                  </Text>
                  <Btn small kind="ghost" title={t('copy')} onPress={copyPay} style={{ alignSelf: 'flex-start' }} />
                </View>
              )}
              <Row style={{ marginTop: 12 }}>
                {!free && mine.status !== 'paid' && <Btn title={mine.receiptUrl ? t('changeReceipt') : t('sendReceipt')} loading={busy} onPress={pickReceipt} />}
                {!free && !!mine.receiptUrl && <Btn kind="ghost" title={t('seeReceipt')} onPress={() => setViewing(mine)} />}
                <Btn kind="ghost" title={t('leave')} onPress={() => run(() => setGoing(g.gid, game.id, g.me, false, mine))} />
              </Row>
            </Card>
          )}

          <Card>
            <H2>{t('confirmed')}</H2>
            {inList.length ? inList.map(row) : <P muted>{t('nobodyYet')}</P>}
            {wait.length > 0 && (
              <>
                <Text style={{ color: c.ink, fontWeight: '800', fontSize: 18, marginTop: 14 }}>{t('waitlist')}</Text>
                {wait.map((r, i) => row(r, i + cap))}
              </>
            )}
            {g.isAdmin && (
              <Btn
                small
                kind="danger"
                title={sureDel ? t('confirmDelete') : t('deleteGame')}
                style={{ marginTop: 14, alignSelf: 'flex-start' }}
                onPress={() => (sureDel ? run(() => deleteGame(g.gid, game.id)).then(() => setSureDel(false)) : setSureDel(true))}
              />
            )}
          </Card>
        </>
      )}

      {g.isAdmin && <NewGame />}

      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <View style={{ flex: 1, backgroundColor: '#000b', justifyContent: 'center', padding: 16 }}>
          <Card style={{ maxHeight: '90%' }}>
            {viewing && (
              <>
                <H2>{t('receiptOf', { name: g.nameOf(viewing.uid) })}</H2>
                {viewing.receiptAt ? <P muted>{new Date(viewing.receiptAt).toLocaleString(locale)}</P> : null}
                {viewing.receiptPath?.endsWith('.pdf') ? (
                  <Btn title="PDF" onPress={() => Linking.openURL(viewing.receiptUrl!)} style={{ marginVertical: 12 }} />
                ) : (
                  <Image source={{ uri: viewing.receiptUrl }} style={{ width: '100%', height: 420, marginVertical: 12, borderRadius: 10 }} resizeMode="contain" />
                )}
              </>
            )}
            <Btn kind="ghost" title={t('close')} onPress={() => setViewing(null)} />
          </Card>
        </View>
      </Modal>
    </ScrollView>
  );
}

function NewGame() {
  const g = useG();
  const { t, locale } = useI18n();
  const toast = useToast();
  const init = new Date();
  init.setDate(init.getDate() + 1);
  init.setHours(20, 0, 0, 0);
  const [when, setWhen] = useState(init);
  // começa como o último jogo marcado: quem divide o total costuma dividir sempre
  const lastSplit = !!g.games.reduce<Game | null>((a, b) => (!a || b.createdAt > a.createdAt ? b : a), null)?.split;
  const [mode, setMode] = useState<'each' | 'split'>(lastSplit ? 'split' : 'each');
  const [price, setPrice] = useState(lastSplit ? '' : String(g.group.price || ''));
  const [isFree, setIsFree] = useState(!(g.group.price > 0));
  const [spots, setSpots] = useState(String(g.group.spots || 14));
  const [noLimit, setNoLimit] = useState(false);
  const [format, setFormat] = useState(g.group.format ?? 7);
  const [place, setPlace] = useState('');
  const [notes, setNotes] = useState('');
  const [show, setShow] = useState<'date' | 'time' | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const id = await createGame(g.gid, {
        when: when.getTime(),
        createdBy: g.me,
        price: isFree ? 0 : Number(price.replace(',', '.')) || 0,
        ...(!isFree && mode === 'split' ? { split: true } : {}),
        spots: noLimit ? 0 : Math.max(2, Number(spots) || 14),
        format,
        place: place.trim(),
        notes: notes.trim(),
      });
      g.setSelId(id);
      setPlace('');
      setNotes('');
      toast(t('gameScheduled'));
    } catch {
      toast(t('saveError'));
    } finally {
      setBusy(false);
    }
  };

  const pad = (n: number) => String(n).padStart(2, '0');
  const webDate = `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`;
  const webTime = `${pad(when.getHours())}:${pad(when.getMinutes())}`;

  return (
    <Card>
      <H2>{t('newGame')}</H2>
      {Platform.OS === 'web' ? (
        <Row>
          <View style={{ flex: 1, minWidth: 140 }}>
            <Field
              label={t('date')}
              defaultValue={webDate}
              placeholder="YYYY-MM-DD"
              onChangeText={(v) => {
                const [y, m, d] = v.split('-').map(Number);
                if (y && m && d) setWhen(new Date(y, m - 1, d, when.getHours(), when.getMinutes()));
              }}
            />
          </View>
          <View style={{ flex: 1, minWidth: 100 }}>
            <Field
              label={t('time')}
              defaultValue={webTime}
              placeholder="20:00"
              onChangeText={(v) => {
                const [h, mi] = v.split(':').map(Number);
                if (!isNaN(h) && !isNaN(mi)) setWhen(new Date(when.getFullYear(), when.getMonth(), when.getDate(), h, mi));
              }}
            />
          </View>
        </Row>
      ) : (
        <Row style={{ marginTop: 10 }}>
          <Btn kind="ghost" title={`📅 ${when.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: 'short' })}`} onPress={() => setShow('date')} />
          <Btn kind="ghost" title={`🕗 ${when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}`} onPress={() => setShow('time')} />
        </Row>
      )}
      {show && Platform.OS !== 'web' && (
        <DateTimePicker
          value={when}
          mode={show}
          is24Hour
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_e, d) => {
            if (Platform.OS !== 'ios') setShow(null);
            if (d) setWhen(d);
          }}
        />
      )}
      {show && Platform.OS === 'ios' && <Btn small title="OK" onPress={() => setShow(null)} style={{ alignSelf: 'flex-end' }} />}
      <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
        <P>{t('freeGame')}</P>
        <Switch value={isFree} onValueChange={setIsFree} trackColor={{ true: brand.green }} />
      </Row>
      <Row style={{ justifyContent: 'space-between', marginTop: 8, flexWrap: 'nowrap' }}>
        <View style={{ flex: 1 }}>
          <P>{t('noLimitLabel')}</P>
          <P muted>{t('noLimitHint')}</P>
        </View>
        <Switch value={noLimit} onValueChange={setNoLimit} trackColor={{ true: brand.green }} />
      </Row>
      {!isFree && (
        <View style={{ marginTop: 10 }}>
          <Segmented
            value={mode}
            onChange={(m) => {
              setMode(m);
              // o valor padrão do grupo é por pessoa: não serve como total
              setPrice(m === 'split' ? '' : String(g.group.price || ''));
            }}
            options={[
              { v: 'each', label: t('pricePerPerson') },
              { v: 'split', label: t('priceSplit') },
            ]}
          />
          {mode === 'split' && <P muted style={{ marginTop: 6 }}>{t('splitHint')}</P>}
        </View>
      )}
      <FormatPicker value={format} onChange={(n) => { setFormat(n); setSpots(String(n * 2)); }} />
      <Row style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1, minWidth: 120 }}>
          {isFree ? (
            <View style={{ marginTop: 10, minHeight: 46, justifyContent: 'flex-end' }}>
              <P muted>{t('free')}</P>
            </View>
          ) : (
            <Field label={`${mode === 'split' ? t('totalCost') : t('price')} (${g.group.currency})`} value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
          )}
        </View>
        <View style={{ flex: 1, minWidth: 100 }}>
          {noLimit ? (
            <View style={{ marginTop: 10, minHeight: 46, justifyContent: 'flex-end' }}>
              <P muted>{t('noLimit')}</P>
            </View>
          ) : (
            <Field label={t('spots')} value={spots} onChangeText={setSpots} keyboardType="number-pad" />
          )}
        </View>
      </Row>
      <Field label={t('placeOptional')} value={place} onChangeText={setPlace} placeholder={g.group.location} />
      <Field label={t('notes')} value={notes} onChangeText={setNotes} placeholder={t('notesPh')} />
      <Btn title={t('schedule')} kind="accent" loading={busy} onPress={save} style={{ marginTop: 14, alignSelf: 'flex-start' }} />
    </Card>
  );
}

// O horário aparece no fuso de quem está vendo. Se o campo fica em outro fuso, mostra também o horário de lá.
function VenueTime({ when, tz }: { when: number; tz?: string }) {
  const { t, locale } = useI18n();
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!tz || !here || tz === here) return null;
  const opts: Intl.DateTimeFormatOptions = { weekday: 'short', hour: '2-digit', minute: '2-digit' };
  let there: string;
  try {
    there = new Date(when).toLocaleString(locale, { ...opts, timeZone: tz });
  } catch {
    return null;
  }
  if (there === new Date(when).toLocaleString(locale, opts)) return null;
  const city = tz.split('/').pop()!.replace(/_/g, ' ');
  return <P muted>🌍 {t('venueTime', { time: there, city })}</P>;
}
