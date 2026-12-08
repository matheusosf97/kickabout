import React from 'react';
import { Text, View } from 'react-native';
import { useI18n, type Key } from '../i18n';
import type { Position } from '../types';
import { Segmented, useColors } from '../ui';

export const POS_ICON: Record<Position, string> = { gk: '🧤', def: '🛡️', mid: '🔄', fwd: '🎯' };
export const POS_KEY: Record<Position, Key> = { gk: 'posGk', def: 'posDef', mid: 'posMid', fwd: 'posFwd' };
const LEVEL_KEY: Record<number, Key> = { 2: 'lvlBeginner', 3: 'lvlMid', 4: 'lvlAdvanced' };

/** Posição preferida e autoavaliação (ambas opcionais; tocar de novo desmarca). */
export function PlayerFields({
  pos,
  selfLevel,
  onChange,
}: {
  pos: Position | null | undefined;
  selfLevel: number | null | undefined;
  onChange: (patch: { pos?: Position | null; selfLevel?: number | null }) => void;
}) {
  const { t } = useI18n();
  const c = useColors();
  const label = (k: Key) => <Text style={{ color: c.ink, fontWeight: '600', fontSize: 14, marginBottom: 6, marginTop: 12 }}>{t(k)}</Text>;
  return (
    <View>
      {label('posLabel')}
      <Segmented<Position | ''>
        value={pos ?? ''}
        onChange={(v) => onChange({ pos: v === pos ? null : (v as Position) })}
        options={(['gk', 'def', 'mid', 'fwd'] as Position[]).map((v) => ({ v, label: `${POS_ICON[v]} ${t(POS_KEY[v])}` }))}
      />
      {label('selfLevelLabel')}
      <Segmented<string>
        value={selfLevel ? String(selfLevel) : ''}
        onChange={(v) => onChange({ selfLevel: Number(v) === selfLevel ? null : Number(v) })}
        options={[2, 3, 4].map((n) => ({ v: String(n), label: t(LEVEL_KEY[n]) }))}
      />
      <Text style={{ color: c.mut, fontSize: 13, marginTop: 6 }}>{t('selfLevelHint')}</Text>
    </View>
  );
}

export const posLabel = (pos: Position | undefined, t: (k: Key) => string) => (pos ? `${POS_ICON[pos]} ${t(POS_KEY[pos])}` : '');
