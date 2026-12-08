import React, { useMemo, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Key, useI18n } from '../i18n';
import { seasons, sortFor, standings, type Standing, type View as RankView } from '../standings';
import { Avatar, Card, H2, P, Segmented, useColors, brand } from '../ui';
import { useG } from './GroupScreen';

type Col = { k: keyof Standing; label: Key | string; wideOnly?: boolean; fmt?: (s: Standing) => string };
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

const COLS: Record<RankView, Col[]> = {
  table: [
    { k: 'pts', label: 'colPts' },
    { k: 'played', label: 'gamesShort' },
    { k: 'won', label: 'colW' },
    { k: 'drawn', label: 'colD' },
    { k: 'lost', label: 'colL' },
    { k: 'gd', label: 'colGD', fmt: (s) => signed(s.gd) },
    { k: 'pct', label: '%', wideOnly: true },
  ],
  scorers: [
    { k: 'goals', label: '⚽' },
    { k: 'assists', label: '🅰️' },
    { k: 'played', label: 'gamesShort' },
    { k: 'ga', label: 'G+A', wideOnly: true },
  ],
  assists: [
    { k: 'assists', label: '🅰️' },
    { k: 'goals', label: '⚽' },
    { k: 'played', label: 'gamesShort' },
    { k: 'ga', label: 'G+A', wideOnly: true },
  ],
  mvp: [
    { k: 'mvps', label: '⭐' },
    { k: 'ga', label: 'G+A' },
    { k: 'played', label: 'gamesShort' },
  ],
};
const VIEWS: { v: RankView; label: Key }[] = [
  { v: 'table', label: 'viewTable' },
  { v: 'scorers', label: 'viewScorers' },
  { v: 'assists', label: 'viewAssists' },
  { v: 'mvp', label: 'viewMvp' },
];
// só entra na tabela de artilharia/assistências/craques quem tem pelo menos 1
const MAIN: Record<RankView, keyof Standing> = { table: 'played', scorers: 'goals', assists: 'assists', mvp: 'mvps' };

export function RankingTab() {
  const g = useG();
  const { t } = useI18n();
  const c = useColors();
  const { width } = useWindowDimensions();
  const years = useMemo(() => seasons(g.games), [g.games]);
  const [period, setPeriod] = useState<string>(String(years[0]));
  const [view, setView] = useState<RankView>('table');
  const season = period === 'all' ? 'all' : Number(period);

  const all = useMemo(() => standings(g.games, season), [g.games, season]);
  const sorted = (v: RankView) => all.filter((s) => (s[MAIN[v]] as number) > 0).sort(sortFor(v, g.nameOf));
  const lines = sorted(view);
  const cols = COLS[view].filter((x) => width >= 460 || !x.wideOnly);
  const label = (l: string) => (/^[a-z]/i.test(l) && l.length > 3 ? t(l as Key) : l);

  const highlights: { icon: string; title: Key; s?: Standing; value: (s: Standing) => string }[] = [
    { icon: '🏆', title: 'hlLeader', s: sorted('table')[0], value: (s) => t('ptsUnit', { n: s.pts }) },
    { icon: '⚽', title: 'hlScorer', s: sorted('scorers')[0], value: (s) => `${s.goals} ${t('goals').toLowerCase()}` },
    { icon: '🅰️', title: 'hlAssists', s: sorted('assists')[0], value: (s) => `${s.assists} ${t('assists').toLowerCase()}` },
    { icon: '⭐', title: 'hlMvp', s: sorted('mvp')[0], value: (s) => `${s.mvps}×` },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <H2>{t('rankingTitle')}</H2>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
        <Segmented
          value={period}
          onChange={setPeriod}
          options={[...years.map((y) => ({ v: String(y), label: `${t('season')} ${y}` })), { v: 'all', label: t('allTime') }]}
        />
      </ScrollView>

      {!all.length ? (
        <Card style={{ marginTop: 12 }}>
          <P muted>{t('noStats')}</P>
        </Card>
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14, marginBottom: 14 }}>
            {highlights.map((h) => (
              <View key={h.title} style={{ flexGrow: 1, flexBasis: '45%', backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 14, padding: 12 }}>
                <Text style={{ color: c.mut, fontSize: 12, fontWeight: '700' }}>
                  {h.icon} {t(h.title).toUpperCase()}
                </Text>
                {h.s ? (
                  <>
                    <Text style={{ color: c.ink, fontSize: 16, fontWeight: '800', marginTop: 4 }} numberOfLines={1}>
                      {g.nameOf(h.s.uid)}
                    </Text>
                    <Text style={{ color: brand.green, fontWeight: '700' }}>{h.value(h.s)}</Text>
                  </>
                ) : (
                  <Text style={{ color: c.mut, marginTop: 4 }}>—</Text>
                )}
              </View>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 12 }}>
            <Segmented value={view} onChange={setView} options={VIEWS.map((x) => ({ v: x.v, label: t(x.label) }))} />
          </ScrollView>

          {!lines.length ? (
            <Card>
              <P muted>{t('noStats')}</P>
            </Card>
          ) : (
            <Card style={{ padding: 0, overflow: 'hidden' }}>
              <View style={{ flexDirection: 'row', backgroundColor: brand.green, paddingVertical: 10, paddingHorizontal: 12 }}>
                <Text style={{ color: '#fff', fontWeight: '700', width: 26 }}>#</Text>
                <Text style={{ color: '#fff', fontWeight: '700', flex: 1 }} />
                {cols.map((x, j) => (
                  <Text key={x.k} style={{ color: '#fff', fontWeight: j === 0 ? '800' : '600', width: 34, textAlign: 'right', opacity: j === 0 ? 1 : 0.85 }}>
                    {label(x.label)}
                  </Text>
                ))}
              </View>
              {lines.map((l, i) => (
                <View
                  key={l.uid}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, backgroundColor: l.uid === g.me ? c.bg : 'transparent' }}
                >
                  <Text style={{ color: i < 3 ? brand.orange : c.mut, fontWeight: '800', width: 26 }}>{i + 1}</Text>
                  <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <Avatar name={g.nameOf(l.uid)} size={26} />
                    <Text style={{ color: c.ink, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
                      {g.nameOf(l.uid)}
                    </Text>
                  </View>
                  {cols.map((x, j) => (
                    <Text key={x.k} style={{ color: j === 0 ? c.ink : c.mut, fontWeight: j === 0 ? '800' : '500', width: 34, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                      {x.fmt ? x.fmt(l) : String(l[x.k])}
                    </Text>
                  ))}
                </View>
              ))}
            </Card>
          )}
          <P muted>{view === 'table' ? t('tableLegend') : `⚽ ${t('goals')} · 🅰️ ${t('assists')} · ⭐ ${t('mvp')} · ${t('gamesShort')} ${t('games')}`}</P>
        </>
      )}
    </ScrollView>
  );
}
