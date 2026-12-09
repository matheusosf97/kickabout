import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { loadRsvps, useProEnforced } from '../data';
import { useI18n } from '../i18n';
import { ledger, ledgerCsv } from '../ledger';
import { useOpenPro } from '../pro';
import { shareTextFile } from '../exportFile';
import { Btn, Card, H2, P, Row, Segmented, money, useColors, useToast } from '../ui';
import { useG } from './GroupScreen';
import type { Rsvp } from '../types';

type Range = 'year' | '3m' | 'all';

/** Pro (organizadores): quem está devendo, quanto entrou e o relatório da temporada em planilha. */
export function MoneyReport() {
  const g = useG();
  const { t, locale } = useI18n();
  const c = useColors();
  const toast = useToast();
  const openPro = useOpenPro();
  const [range, setRange] = useState<Range>('year');
  const [data, setData] = useState<{ key: string; rsvps: Record<string, Rsvp[]> } | null>(null);
  const [now] = useState(() => Date.now());
  const [all, setAll] = useState(false);

  const from = range === 'all' ? 0 : range === '3m' ? now - 91 * 864e5 : new Date(new Date(now).getFullYear(), 0, 1).getTime();
  const games = g.games.filter((x) => x.when >= from && x.when <= now);
  const key = `${g.gid}:${games.map((x) => x.id).join(',')}`;
  const enforced = useProEnforced();
  const pro = !enforced || !!g.group.pro;

  useEffect(() => {
    if (!pro || !g.isAdmin) return;
    let live = true;
    loadRsvps(
      g.gid,
      key.split(':')[1].split(',').filter(Boolean),
    )
      .then((rsvps) => live && setData({ key, rsvps }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [key, pro, g.isAdmin, g.gid]);

  if (!g.isAdmin) return null;
  if (!pro)
    return (
      <Card style={{ borderColor: '#FF6A1F', borderWidth: 1.5 }}>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <H2>💸 {t('debtTitle')}</H2>
          <ProTag />
        </Row>
        <P muted>{t('debtTeaser')}</P>
        <Btn small kind="accent" title={t('proSee')} onPress={() => openPro('dunning')} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
      </Card>
    );

  const ready = data?.key === key;
  const { rows, total } = ledger(games, ready ? data.rsvps : {}, now);
  const owing = rows.filter((r) => r.owedAmt > 0);
  const cur = g.group.currency;
  const m = (n: number) => money(n, cur, locale);

  const exportCsv = async () => {
    const head = [t('csvName'), t('csvGames'), t('csvPaidGames'), t('csvPaid'), t('csvReviewGames'), t('csvReview'), t('csvOwedGames'), t('csvOwed')];
    const csv = ledgerCsv(rows, g.nameOf, head);
    const day = new Date(now).toISOString().slice(0, 10);
    const safe = g.group.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'kickabout';
    try {
      await shareTextFile(`${safe}-${day}.csv`, csv, 'text/csv');
    } catch {
      toast(t('saveError'));
    }
  };

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <H2>💸 {t('debtTitle')}</H2>
        {enforced && <ProTag />}
      </Row>
      <Segmented
        value={range}
        onChange={setRange}
        options={[
          { v: 'year', label: t('rangeYear') },
          { v: '3m', label: t('range3m') },
          { v: 'all', label: t('rangeAll') },
        ]}
      />
      {!ready ? (
        <P muted style={{ marginTop: 10 }}>{t('loading')}</P>
      ) : (
        <>
          <Row style={{ marginTop: 12, gap: 10 }}>
            <Stat label={t('moneyIn')} value={m(total.paidAmt)} />
            <Stat label={t('moneyReview')} value={m(total.reviewAmt)} />
            <Stat label={t('moneyOwed')} value={m(total.owedAmt)} warn={total.owedAmt > 0} />
          </Row>
          <P muted style={{ marginTop: 10 }}>{t('debtGames', { n: games.length })}</P>
          {owing.length === 0 ? (
            <P style={{ marginTop: 10 }}>🎉 {t('nobodyOwes')}</P>
          ) : (
            <View style={{ marginTop: 8 }}>
              {(all ? owing : owing.slice(0, 8)).map((r) => (
                <Row key={r.uid} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line, flexWrap: 'nowrap' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.ink, fontWeight: '700' }}>{g.nameOf(r.uid)}</Text>
                    <P muted>{t(r.owed === 1 ? 'owesGames1' : 'owesGames', { n: r.owed })}</P>
                  </View>
                  <Text style={{ color: c.bad, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{m(r.owedAmt)}</Text>
                </Row>
              ))}
              {owing.length > 8 && !all && <Btn small kind="ghost" title={t('seeAll', { n: owing.length })} onPress={() => setAll(true)} style={{ alignSelf: 'flex-start', marginTop: 8 }} />}
            </View>
          )}
          <P muted style={{ marginTop: 10 }}>{t('dunningOn')}</P>
          <Btn kind="ghost" title={`📄 ${t('exportReport')}`} onPress={exportCsv} disabled={!rows.length} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
        </>
      )}
    </Card>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, minWidth: 96, backgroundColor: c.bg, borderRadius: 12, padding: 10 }}>
      <Text style={{ color: warn ? c.bad : c.ink, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text style={{ color: c.mut, fontSize: 12, marginTop: 2 }}>{label}</Text>
    </View>
  );
}

export function ProTag() {
  return <Text style={{ color: '#fff', backgroundColor: '#FF6A1F', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1, fontWeight: '800', fontSize: 11, overflow: 'hidden' }}>PRO</Text>;
}
