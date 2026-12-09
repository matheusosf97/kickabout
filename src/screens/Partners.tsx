import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { myPlayHistory } from '../data';
import { useI18n } from '../i18n';
import { partners, type PartnerRow } from '../partners';
import type { Game } from '../types';
import { Avatar, Card, H2, P, useColors } from '../ui';

/** Minha conta: com quem mais joguei no mesmo time e contra quem, em todos os grupos. */
export function Partners({ uid, groupIds }: { uid: string; groupIds: string[] }) {
  const { t } = useI18n();
  const c = useColors();
  const key = groupIds.join(',');
  const [data, setData] = useState<{ key: string; games: Game[]; names: Record<string, string> } | null>(null);
  useEffect(() => {
    let alive = true;
    myPlayHistory(key ? key.split(',') : []).then((r) => alive && setData({ key, ...r }));
    return () => {
      alive = false;
    };
  }, [key]);
  const res = useMemo(() => (data ? partners(data.games, uid) : null), [data, uid]);
  const loading = !data || data.key !== key;

  const list = (rows: PartnerRow[]) =>
    rows.slice(0, 5).map((r) => (
      <View key={r.uid} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
        <Avatar name={data?.names[r.uid] || '?'} size={30} />
        <Text style={{ color: c.ink, fontWeight: '600', flex: 1 }} numberOfLines={1}>
          {data?.names[r.uid] || '—'}
        </Text>
        <Text style={{ color: c.mut, fontSize: 13 }}>{t('partnersRow', { n: r.games, w: r.wins })}</Text>
      </View>
    ));

  return (
    <Card>
      <H2>{t('partnersTitle')}</H2>
      <P muted>{t('partnersHint')}</P>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 12 }} />
      ) : !res?.with.length ? (
        <P muted style={{ marginTop: 8 }}>{t('partnersNone')}</P>
      ) : (
        <>
          <Text style={{ color: c.ink, fontWeight: '800', marginTop: 12 }}>🤝 {t('partnersWith')}</Text>
          {list(res.with)}
          {!!res.against.length && <Text style={{ color: c.ink, fontWeight: '800', marginTop: 12 }}>⚔️ {t('partnersVs')}</Text>}
          {list(res.against)}
        </>
      )}
    </Card>
  );
}
