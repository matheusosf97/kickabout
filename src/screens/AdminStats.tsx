import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { requestStats, useAppStats } from '../data';
import { useI18n } from '../i18n';
import { Btn, Card, H1, H2, P, Row, brand, useColors, useToast } from '../ui';

/** Painel do app (só para os donos): quantas pessoas usam, por plataforma, e o que estão criando. */
export function AdminStats({ uid, onBack }: { uid: string; onBack: () => void }) {
  const { t, locale } = useI18n();
  const c = useColors();
  const ins = useSafeAreaInsets();
  const toast = useToast();
  const { stats, days } = useAppStats();
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setBusy(true);
    try {
      await requestStats(uid);
      toast(t('statsRefreshing'));
    } catch {
      toast(t('saveError'));
    } finally {
      setTimeout(() => setBusy(false), 4000);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={{ backgroundColor: brand.green, paddingTop: ins.top + 14, paddingBottom: 22, paddingHorizontal: 20 }}>
        <Pressable accessibilityRole="button" onPress={onBack} style={{ paddingVertical: 6 }}>
          <Text style={{ color: '#fff', fontWeight: '700' }}>‹ {t('myAccount')}</Text>
        </Pressable>
        <H1 color="#fff">📊 {t('statsTitle')}</H1>
        <P style={{ color: '#ffffffc0' }}>
          {stats ? t('statsUpdated', { time: new Date(stats.at).toLocaleString(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : t('statsNone')}
        </P>
      </View>
      <View style={{ padding: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Btn title={t('statsRefresh')} kind="ghost" small loading={busy} onPress={refresh} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
        {stats && (
          <>
            <Card>
              <H2>{t('statsPeople')}</H2>
              <Row style={{ marginTop: 10, gap: 10 }}>
                <Tile label={t('statsAccounts')} value={stats.total} />
                <Tile label={t('statsNew7')} value={stats.new7} />
              </Row>
              <Row style={{ marginTop: 10, gap: 10 }}>
                <Tile label={t('statsToday')} value={stats.today} />
                <Tile label={t('stats7')} value={stats.d7} />
                <Tile label={t('stats30')} value={stats.d30} />
              </Row>
            </Card>

            <Card>
              <H2>{t('statsDaily')}</H2>
              <DailyBars days={days} />
            </Card>

            <Card>
              <H2>{t('statsPlatforms')}</H2>
              <Row style={{ marginTop: 8, paddingBottom: 6, borderBottomWidth: 1, borderColor: c.line }}>
                <P muted style={{ flex: 1 }}> </P>
                <P muted style={{ width: 80, textAlign: 'right' }}>{t('statsAccounts')}</P>
                <P muted style={{ width: 90, textAlign: 'right' }}>{t('stats7')}</P>
              </Row>
              {(
                [
                  ['ios', '📱 iPhone'],
                  ['android', '🤖 Android'],
                  ['web', '🌐 Web'],
                  ['other', t('statsOther')],
                ] as const
              ).map(([k, label]) => (
                <Row key={k} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: c.line }}>
                  <P style={{ flex: 1 }}>{label}</P>
                  <P style={{ width: 80, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{stats.platforms[k]?.total ?? 0}</P>
                  <P style={{ width: 90, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{stats.platforms[k]?.d7 ?? 0}</P>
                </Row>
              ))}
              <P muted style={{ marginTop: 8 }}>{t('statsOtherHint')}</P>
            </Card>

            <Card>
              <H2>{t('statsContent')}</H2>
              <Row style={{ marginTop: 10, gap: 10 }}>
                <Tile label={t('statsGroups')} value={stats.groups} />
                <Tile label={t('statsOpenGroups')} value={stats.openGroups} />
              </Row>
              <Row style={{ marginTop: 10, gap: 10 }}>
                <Tile label={t('statsGames')} value={stats.games} />
                <Tile label={t('statsUpcoming')} value={stats.upcoming} />
              </Row>
              <Row style={{ marginTop: 10, gap: 10 }}>
                <Tile label={t('statsClubs')} value={stats.clubs} />
                <Tile label={t('statsChallenges')} value={stats.challenges} />
              </Row>
            </Card>
          </>
        )}
      </View>
    </ScrollView>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, minWidth: 90, backgroundColor: c.bg, borderRadius: 12, padding: 12 }}>
      <Text style={{ color: c.ink, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{value ?? 0}</Text>
      <Text style={{ color: c.mut, fontSize: 13, marginTop: 2 }}>{label}</Text>
    </View>
  );
}

/** Pessoas ativas por dia (uma série só: sem legenda). Toque numa barra para ver o número. */
function DailyBars({ days }: { days: { day: string; today: number }[] }) {
  const c = useColors();
  const { t, locale } = useI18n();
  const [sel, setSel] = useState<number | null>(null);
  if (!days.length) return <P muted style={{ marginTop: 6 }}>{t('statsNoHistory')}</P>;
  const max = Math.max(1, ...days.map((d) => d.today));
  const H = 120;
  const fmt = (k: string) => {
    const [y, m, d] = k.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(locale, { day: '2-digit', month: 'short' });
  };
  const shown = sel ?? days.length - 1;
  return (
    <View style={{ marginTop: 10 }}>
      <P style={{ fontWeight: '700' }}>
        {fmt(days[shown].day)}: {t('statsActiveN', { n: days[shown].today })}
      </P>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: H, marginTop: 8, gap: 2, borderBottomWidth: 1, borderColor: c.line }}>
        {days.map((d, i) => (
          <Pressable
            key={d.day}
            accessibilityRole="button"
            accessibilityLabel={`${fmt(d.day)}: ${d.today}`}
            onPress={() => setSel(i)}
            style={{ flex: 1, height: H, justifyContent: 'flex-end', alignItems: 'center' }}
          >
            <View
              style={{
                width: '100%',
                maxWidth: 28,
                height: Math.max(2, (d.today / max) * (H - 8)),
                backgroundColor: brand.green,
                opacity: i === shown ? 1 : 0.55,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
              }}
            />
          </Pressable>
        ))}
      </View>
      <Row style={{ justifyContent: 'space-between', marginTop: 4 }}>
        <P muted style={{ fontSize: 12 }}>{fmt(days[0].day)}</P>
        <P muted style={{ fontSize: 12 }}>{fmt(days[days.length - 1].day)}</P>
      </Row>
    </View>
  );
}
