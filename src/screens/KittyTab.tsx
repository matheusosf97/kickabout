import React, { useState } from 'react';
import { Image, Linking, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { createExpense, deleteExpense, reviewContrib, sendContribution, shareOf, useContribs, useExpenses } from '../data';
import { useI18n } from '../i18n';
import type { Contrib, Expense, ExpenseKind } from '../types';
import { Avatar, Btn, Card, Field, H2, P, Row, Segmented, money, useColors, useToast, brand } from '../ui';
import { StatusChip } from './common';
import { startOfToday, useG } from './GroupScreen';
import { MoneyReport } from './MoneyReport';

type Viewing = { url: string; path?: string; title: string } | null;

async function pickImage() {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
  if (res.canceled || !res.assets?.[0]) return null;
  return { uri: res.assets[0].uri, mime: res.assets[0].mimeType || 'image/jpeg' };
}

export function KittyTab() {
  const g = useG();
  const { t } = useI18n();
  const list = useExpenses(g.gid);
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Viewing>(null);
  const c = useColors();

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <MoneyReport />
      <H2>{t('kittyTitle')}</H2>
      <P muted>{t('kittyHint')}</P>
      {creating ? (
        <NewExpense onDone={(id) => (setCreating(false), id && setOpen(id))} />
      ) : (
        <Btn title={`+ ${t('newExpense')}`} kind="accent" onPress={() => setCreating(true)} style={{ alignSelf: 'flex-start', marginVertical: 14 }} />
      )}
      {list && !list.length && !creating && (
        <Card>
          <P muted>{t('noExpenses')}</P>
        </Card>
      )}
      {list?.map((e) => (
        <ExpenseCard key={e.id} e={e} open={open === e.id} onToggle={() => setOpen(open === e.id ? null : e.id)} onView={setViewing} />
      ))}
      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <View style={{ flex: 1, backgroundColor: '#000b', justifyContent: 'center', padding: 16 }}>
          <Card style={{ maxHeight: '90%' }}>
            {viewing && (
              <>
                <H2>{viewing.title}</H2>
                {viewing.path?.endsWith('.pdf') ? (
                  <Btn title="PDF" onPress={() => Linking.openURL(viewing.url)} style={{ marginVertical: 12 }} />
                ) : (
                  <Image source={{ uri: viewing.url }} style={{ width: '100%', height: 420, marginVertical: 12, borderRadius: 10, backgroundColor: c.bg }} resizeMode="contain" />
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

function NewExpense({ onDone }: { onDone: (id?: string) => void }) {
  const g = useG();
  const { t, locale } = useI18n();
  const c = useColors();
  const toast = useToast();
  const [kind, setKind] = useState<ExpenseKind>('split');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [payTo, setPayTo] = useState(g.isAdmin ? g.group.payInfo : '');
  const memberIds = Object.keys(g.members).sort((a, b) => g.nameOf(a).localeCompare(g.nameOf(b)));
  const [who, setWho] = useState<string[]>(memberIds);
  const [receipt, setReceipt] = useState<{ uri: string; mime: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const total = Number(amount.replace(',', '.')) || 0;
  const share = who.length ? Math.ceil((total * 100) / who.length) / 100 : 0;
  const lastGame = [...g.games].reverse().find((x) => x.when < startOfToday() + 864e5 && x.teams?.length);
  const lastPlayers = lastGame?.teams?.flat().filter((u) => g.members[u]) ?? [];
  const toggle = (u: string) => setWho(who.includes(u) ? who.filter((x) => x !== u) : [...who, u]);
  const valid = title.trim() && (kind === 'kitty' || (total > 0 && who.length > 0));

  const save = async () => {
    setBusy(true);
    try {
      const id = await createExpense(
        g.gid,
        g.me,
        { kind, title: title.trim(), total, payTo: payTo.trim(), ...(kind === 'split' ? { participants: who } : {}) },
        receipt ?? undefined,
      );
      toast(t('expenseCreated'));
      onDone(id);
    } catch {
      toast(t('saveError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={{ marginTop: 14 }}>
      <H2>{t('newExpense')}</H2>
      <Segmented<ExpenseKind> value={kind} onChange={setKind} options={[{ v: 'split', label: t('kindSplit') }, { v: 'kitty', label: t('kindKitty') }]} />
      <Field label={t('expTitle')} value={title} onChangeText={setTitle} placeholder={kind === 'split' ? t('expTitlePhSplit') : t('expTitlePhKitty')} maxLength={60} />
      <Field
        label={`${kind === 'split' ? t('totalAmount') : t('goalOptional')} (${g.group.currency})`}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Field label={t('payToField')} value={payTo} onChangeText={setPayTo} placeholder={t('payToPh')} maxLength={200} />

      {kind === 'split' && (
        <View style={{ marginTop: 14 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={{ color: c.ink, fontWeight: '700' }}>{t('splitWith')}</Text>
            <Row>
              <Btn small kind="ghost" title={t('everyone')} onPress={() => setWho(memberIds)} />
              {lastPlayers.length > 0 && <Btn small kind="ghost" title={t('lastGame')} onPress={() => setWho(lastPlayers)} />}
            </Row>
          </Row>
          <Row style={{ marginTop: 8 }}>
            {memberIds.map((u) => {
              const on = who.includes(u);
              return (
                <Pressable
                  key={u}
                  onPress={() => toggle(u)}
                  style={{ paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', borderRadius: 99, borderWidth: 1.5, borderColor: on ? brand.green : c.line, backgroundColor: on ? brand.green : c.card }}
                >
                  <Text style={{ color: on ? '#fff' : c.mut, fontWeight: '600' }}>{g.nameOf(u)}</Text>
                </Pressable>
              );
            })}
          </Row>
          {total > 0 && who.length > 0 && (
            <Text style={{ color: c.ink, fontWeight: '800', fontSize: 18, marginTop: 10 }}>{t('perPerson', { amount: money(share, g.group.currency, locale), n: who.length })}</Text>
          )}
        </View>
      )}

      <Btn
        kind="ghost"
        title={receipt ? t('purchaseAttached') : `📎 ${t('attachPurchase')}`}
        onPress={async () => setReceipt((await pickImage()) ?? receipt)}
        style={{ marginTop: 14, alignSelf: 'flex-start' }}
      />
      <Row style={{ marginTop: 14 }}>
        <Btn title={t('create')} kind="accent" loading={busy} disabled={!valid} onPress={save} />
        <Btn title={t('cancel')} kind="ghost" onPress={() => onDone()} />
      </Row>
    </Card>
  );
}

function ExpenseCard({ e, open, onToggle, onView }: { e: Expense; open: boolean; onToggle: () => void; onView: (v: Viewing) => void }) {
  const g = useG();
  const { t, locale } = useI18n();
  const c = useColors();
  const toast = useToast();
  const contribs = useContribs(g.gid, e.id);
  const [busy, setBusy] = useState(false);
  const [give, setGive] = useState('');
  const [sure, setSure] = useState(false);
  const cur = g.group.currency;
  const fmt = (n: number) => money(n, cur, locale);
  const manager = e.createdBy === g.me || g.isAdmin;
  const share = shareOf(e);
  const paidSum = Object.values(contribs)
    .filter((x) => x.status === 'paid')
    .reduce((s, x) => s + (x.amount || 0), 0);
  const target = e.kind === 'split' ? e.total : e.total || 0;
  const pct = target > 0 ? Math.min(100, (paidSum / target) * 100) : 0;
  const mine = contribs[g.me];
  const iParticipate = e.kind === 'kitty' || !!e.participants?.includes(g.me);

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

  const pay = async (amount: number) => {
    if (!(amount > 0)) return toast(t('amount') + '?');
    const img = await pickImage();
    if (!img) return;
    toast(t('uploading'));
    await run(() => sendContribution(g.gid, e.id, g.me, amount, img.uri, img.mime), t('receiptSent'));
  };

  // linhas: na compra dividida, todos os participantes; na vaquinha, quem contribuiu
  const rows: Contrib[] =
    e.kind === 'split'
      ? (e.participants ?? []).map((u) => contribs[u] ?? { uid: u, amount: share, status: 'pending', at: 0 })
      : Object.values(contribs).sort((a, b) => b.at - a.at);

  return (
    <Card>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.ink, fontSize: 18, fontWeight: '800' }}>
              {e.kind === 'split' ? '🧾 ' : '🐷 '}
              {e.title}
            </Text>
            <P muted>
              {t(e.kind === 'split' ? 'boughtBy' : 'kittyBy', { name: g.nameOf(e.createdBy) })} · {new Date(e.at).toLocaleDateString(locale, { day: '2-digit', month: 'short' })}
            </P>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            {e.kind === 'split' || e.total > 0 ? (
              <Text style={{ color: c.ink, fontWeight: '800', fontSize: 16 }}>{fmt(e.total)}</Text>
            ) : null}
            {mine && iParticipate && e.createdBy !== g.me ? <StatusChip s={mine.status} /> : null}
          </View>
        </Row>
        <View style={{ height: 8, backgroundColor: c.line, borderRadius: 4, marginTop: 10, overflow: 'hidden' }}>
          <View style={{ height: 8, width: `${target > 0 ? pct : paidSum > 0 ? 100 : 0}%`, backgroundColor: brand.green }} />
        </View>
        <P muted style={{ marginTop: 4 }}>
          {target > 0 ? t('ofGoal', { a: fmt(paidSum), b: fmt(target) }) : t('collected', { amount: fmt(paidSum) })}
          {e.kind === 'split' ? ` · ${t('perPerson', { amount: fmt(share), n: e.participants?.length ?? 0 })}` : ''}
        </P>
      </Pressable>

      {open && (
        <View style={{ marginTop: 12, gap: 10 }}>
          {!!e.receiptUrl && (
            <Btn small kind="ghost" title={`🧾 ${t('seePurchase')}`} onPress={() => onView({ url: e.receiptUrl!, path: e.receiptPath, title: e.title })} style={{ alignSelf: 'flex-start' }} />
          )}

          {/* minha parte */}
          {e.createdBy === g.me && e.kind === 'split' ? (
            <P muted>{t('youBought')}</P>
          ) : iParticipate ? (
            <View style={{ backgroundColor: c.bg, borderRadius: 12, padding: 12, gap: 8 }}>
              {mine?.status === 'paid' ? (
                <P>{e.kind === 'kitty' ? t('youGave', { amount: fmt(mine.amount) }) : t('contribPaid')}</P>
              ) : (
                <>
                  {e.kind === 'split' ? (
                    <Text style={{ color: c.ink, fontWeight: '800', fontSize: 18 }}>{t('yourShare', { amount: fmt(share) })}</Text>
                  ) : (
                    <Field label={t('howMuch')} value={give} onChangeText={setGive} keyboardType="decimal-pad" placeholder={mine ? String(mine.amount) : '10'} />
                  )}
                  {mine && <StatusChip s={mine.status} />}
                  {!!e.payTo && (
                    <>
                      <P muted>{t('payTo')}</P>
                      <Text selectable style={{ color: c.ink, fontWeight: '600', fontSize: 16 }}>
                        {e.payTo}
                      </Text>
                      <Btn
                        small
                        kind="ghost"
                        title={t('copy')}
                        style={{ alignSelf: 'flex-start' }}
                        onPress={async () => {
                          await Clipboard.setStringAsync(e.payTo);
                          toast(t('copied'));
                        }}
                      />
                    </>
                  )}
                  <Btn
                    title={mine?.receiptUrl ? t('changeReceipt') : t('sendReceipt')}
                    loading={busy}
                    style={{ alignSelf: 'flex-start' }}
                    onPress={() => pay(e.kind === 'split' ? share : Number(give.replace(',', '.')) || mine?.amount || 0)}
                  />
                </>
              )}
            </View>
          ) : null}

          {/* lista de contribuições */}
          <Text style={{ color: c.ink, fontWeight: '800', fontSize: 16, marginTop: 4 }}>{t('contributions')}</Text>
          {!rows.length && <P muted>{t('noContribs')}</P>}
          {rows.map((r) => (
            <View key={r.uid} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line, gap: 6 }}>
              <Row style={{ flexWrap: 'nowrap' }}>
                <Avatar name={g.nameOf(r.uid)} size={30} />
                <Text style={{ flex: 1, color: c.ink, fontWeight: '600' }} numberOfLines={1}>
                  {g.nameOf(r.uid)}
                  {r.uid === e.createdBy && e.kind === 'split' ? ' 🛒' : ''}
                </Text>
                <Text style={{ color: c.mut, fontWeight: '600' }}>{fmt(r.amount)}</Text>
                <StatusChip s={r.status} />
              </Row>
              {manager && r.uid !== e.createdBy && (
                <Row style={{ paddingLeft: 38 }}>
                  {!!r.receiptUrl && (
                    <Btn small kind="ghost" title={t('seeReceipt')} onPress={() => onView({ url: r.receiptUrl!, path: r.receiptPath, title: t('receiptOf', { name: g.nameOf(r.uid) }) })} />
                  )}
                  {r.status !== 'paid' ? (
                    <Btn
                      small
                      title={r.receiptUrl ? t('approve') : t('paidCash')}
                      onPress={() => run(() => reviewContrib(g.gid, e.id, r.uid, 'paid', g.me, r.amount))}
                    />
                  ) : (
                    <Btn small kind="ghost" title={t('undo')} onPress={() => run(() => reviewContrib(g.gid, e.id, r.uid, r.receiptUrl ? 'review' : 'pending', g.me))} />
                  )}
                  {r.status === 'review' && <Btn small kind="danger" title={t('reject')} onPress={() => run(() => reviewContrib(g.gid, e.id, r.uid, 'rejected', g.me))} />}
                </Row>
              )}
            </View>
          ))}

          {manager && (
            <Btn
              small
              kind="danger"
              title={sure ? t('confirmDelete') : t('deleteExpense')}
              style={{ alignSelf: 'flex-start', marginTop: 6 }}
              onPress={() => (sure ? run(() => deleteExpense(g.gid, e.id)) : setSure(true))}
            />
          )}
        </View>
      )}
    </Card>
  );
}
