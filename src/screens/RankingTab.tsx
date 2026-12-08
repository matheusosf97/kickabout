import React, { useMemo, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Key, useI18n } from '../i18n';
import { Avatar, Card, H2, P, Segmented, useColors, brand } from '../ui';
import { useG } from './GroupScreen';

type Line = { uid: string; games: number; goals: number; assists: number; wins: number; mvps: number; ga: number };
type SortKey = 'goals' | 'assists' | 'ga' | 'wins' | 'games' | 'mvps';
const COLS: { k: SortKey; label: Key; short: string }[] = [
  { k: 'goals', label: 'goals', short: '⚽' },
  { k: 'assists', label: 'assists', short: '🅰️' },
  { k: 'ga', label: 'ga', short: 'G+A' },
  { k: 'wins', label: 'wins', short: '🏅' },
  { k: 'mvps', label: 'mvps', short: '⭐' },
  { k: 'games', label: 'games', short: '' },
];

export function RankingTab() {
  const g = useG();
  const { t } = useI18n();
  const c = useColors();
  const [sortBy, setSortBy] = useState<SortKey>('goals');
  const [period, setPeriod] = useState<'season' | 'all'>('season');
  const { width } = useWindowDimensions();
  const narrow = ['goals', 'assists', 'games'] as SortKey[];
  if (!narrow.includes(sortBy)) narrow.splice(2, 0, sortBy);
  const shown = width < 460 ? COLS.filter((x) => narrow.includes(x.k)) : COLS;

  const lines = useMemo(() => {
    const year = new Date().getFullYear();
    const map: Record<string, Line> = {};
    const L = (u: string) => (map[u] ??= { uid: u, games: 0, goals: 0, assists: 0, wins: 0, mvps: 0, ga: 0 });
    for (const game of g.games) {
      if (!game.stats || !game.teams) continue;
      if (period === 'season' && new Date(game.when).getFullYear() !== year) continue;
      const scores = game.scores ?? [];
      const top = Math.max(...scores, 0);
      const winners = scores.filter((s) => s === top).length === 1 ? scores.indexOf(top) : -1; // empate = sem vencedor
      game.teams.forEach((team, i) =>
        team.forEach((u) => {
          const l = L(u);
          l.games++;
          if (i === winners) l.wins++;
        }),
      );
      for (const [u, s] of Object.entries(game.stats)) {
        const l = L(u);
        l.goals += s.goals || 0;
        l.assists += s.assists || 0;
      }
      if (game.mvp) L(game.mvp).mvps++;
    }
    return Object.values(map)
      .map((l) => ({ ...l, ga: l.goals + l.assists }))
      .sort((a, b) => b[sortBy] - a[sortBy] || b.ga - a.ga || b.games - a.games);
  }, [g.games, sortBy, period]);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
      <H2>{t('rankingTitle')}</H2>
      <Segmented
        value={period}
        onChange={setPeriod}
        options={[
          { v: 'season', label: `${t('season')} ${new Date().getFullYear()}` },
          { v: 'all', label: t('allTime') },
        ]}
      />
      <P muted style={{ marginTop: 12 }}>{t('rankBy')}</P>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginTop: 6, marginBottom: 12 }}>
        <Segmented value={sortBy} onChange={setSortBy} options={COLS.map((x) => ({ v: x.k, label: t(x.label) }))} />
      </ScrollView>

      {!lines.length ? (
        <Card>
          <P muted>{t('noStats')}</P>
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', backgroundColor: brand.green, paddingVertical: 10, paddingHorizontal: 12 }}>
            <Text style={{ color: '#fff', fontWeight: '700', width: 28 }}>#</Text>
            <Text style={{ color: '#fff', fontWeight: '700', flex: 1 }} />
            {shown.map((x) => (
              <Text key={x.k} style={{ color: '#fff', fontWeight: sortBy === x.k ? '800' : '600', width: 38, textAlign: 'right', opacity: sortBy === x.k ? 1 : 0.8 }}>
                {x.short || t('gamesShort')}
              </Text>
            ))}
          </View>
          {lines.map((l, i) => (
            <View key={l.uid} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, backgroundColor: l.uid === g.me ? c.bg : 'transparent' }}>
              <Text style={{ color: i < 3 ? brand.orange : c.mut, fontWeight: '800', width: 28 }}>{i + 1}</Text>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <Avatar name={g.nameOf(l.uid)} size={28} />
                <Text style={{ color: c.ink, fontWeight: '600', flexShrink: 1 }} numberOfLines={1}>
                  {g.nameOf(l.uid)}
                </Text>
              </View>
              {shown.map((x) => (
                <Text key={x.k} style={{ color: sortBy === x.k ? c.ink : c.mut, fontWeight: sortBy === x.k ? '800' : '500', width: 38, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                  {l[x.k]}
                </Text>
              ))}
            </View>
          ))}
        </Card>
      )}
      <P muted>⚽ {t('goals')} · 🅰️ {t('assists')} · 🏅 {t('wins')} · ⭐ {t('mvp')} · {t('gamesShort')} {t('games')}</P>
    </ScrollView>
  );
}
