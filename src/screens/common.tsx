import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useI18n } from '../i18n';
import type { PayStatus, Rsvp } from '../types';
import { Avatar, Chip, P, Segmented, useColors, brand } from '../ui';
import { startOfToday, useG } from './GroupScreen';

export function GameChips() {
  const { games, selId, setSelId } = useG();
  const { locale, t } = useI18n();
  const c = useColors();
  const today = startOfToday();
  const up = games.filter((g) => g.when >= today);
  const past = games.filter((g) => g.when < today).reverse().slice(0, 8);
  const list = [...up, ...past];
  if (!list.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 12 }} contentContainerStyle={{ gap: 8 }}>
      {list.map((g) => {
        const on = g.id === selId;
        const d = new Date(g.when);
        return (
          <Pressable
            key={g.id}
            onPress={() => setSelId(g.id)}
            style={{ paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 99, borderWidth: 1.5, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : c.card }}
          >
            <Text style={{ color: on ? c.bg : c.ink, fontWeight: '600' }}>
              {d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' })}
              {g.when < today ? ` · ${t('past')}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function statusTone(s: PayStatus): 'ok' | 'warn' | 'bad' | 'mut' {
  return s === 'paid' ? 'ok' : s === 'review' ? 'warn' : s === 'rejected' ? 'bad' : 'mut';
}
export function StatusChip({ s }: { s: PayStatus }) {
  const { t } = useI18n();
  const label = { paid: t('stPaid'), review: t('stReview'), rejected: t('stRejected'), pending: t('stPending') }[s];
  return <Chip label={label} tone={statusTone(s)} />;
}

// Campo com as fichas dos confirmados: branca = pago, laranja = em análise, vazada = falta pagar
export function Pitch({ players, spots, free }: { players: Rsvp[]; spots: number; free?: boolean }) {
  const { nameOf } = useG();
  const slots = Array.from({ length: spots }, (_, i) => (players[i] ? (free ? { ...players[i], status: 'paid' as const } : players[i]) : null));
  const half = Math.ceil(spots / 2);
  const side = (arr: (Rsvp | null)[], left: boolean) => (
    <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center', gap: 8, paddingVertical: 14, paddingLeft: left ? 14 : 42, paddingRight: left ? 42 : 14 }}>
      {arr.map((p, i) =>
        p ? (
          <View key={i} style={{ alignItems: 'center' }}>
            <View
              style={{
                borderRadius: 20,
                borderWidth: 2,
                borderColor: '#fff',
                backgroundColor: p.status === 'paid' ? '#fff' : p.status === 'review' ? brand.orange : brand.greenDark,
              }}
            >
              {p.status === 'paid' ? (
                <Avatar name={nameOf(p.uid)} size={34} light />
              ) : (
                <View style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>
                    {nameOf(p.uid).trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
                  </Text>
                </View>
              )}
            </View>
          </View>
        ) : (
          <View key={i} style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 1.5, borderColor: '#ffffff55', borderStyle: 'dashed', backgroundColor: brand.greenDark }} />
        ),
      )}
    </View>
  );
  return (
    <View style={{ backgroundColor: brand.greenDark, borderRadius: 16, overflow: 'hidden', minHeight: 190 }}>
      <View style={{ position: 'absolute', top: 10, bottom: 10, left: 10, right: 10, borderWidth: 2, borderColor: '#ffffffaa', borderRadius: 4 }} />
      <View style={{ position: 'absolute', top: 10, bottom: 10, left: '50%', width: 2, backgroundColor: '#ffffffaa' }} />
      <View style={{ position: 'absolute', top: '50%', left: '50%', width: 70, height: 70, marginLeft: -34, marginTop: -35, borderRadius: 35, borderWidth: 2, borderColor: '#ffffffaa' }} />
      <View style={{ flexDirection: 'row', flex: 1, minHeight: 190 }}>
        {side(slots.filter((_, i) => i % 2 === 0).slice(0, half), true)}
        {side(slots.filter((_, i) => i % 2 === 1), false)}
      </View>
    </View>
  );
}

export const FORMATS = [5, 6, 7, 8, 9, 11];

// Tamanho do campo = jogadores por time (5 futsal, 7 society, 11 campo...)
export function FormatPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { t } = useI18n();
  return (
    <View style={{ marginTop: 12, gap: 6 }}>
      <P muted>{t('fieldSize')}</P>
      <Segmented value={String(value)} onChange={(v) => onChange(Number(v))} options={FORMATS.map((n) => ({ v: String(n), label: t('formatLabel', { n }) }))} />
      <P muted>{t('formatHint', { n: value })}</P>
    </View>
  );
}
