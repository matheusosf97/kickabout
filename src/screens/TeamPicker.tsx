import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getLocales } from 'expo-localization';
import { useI18n } from '../i18n';
import { Btn, Field, H2, P, useColors } from '../ui';
import { FavTeam, customTeam, flag, norm, searchTeams, teamName } from '../teams';

/** Botão + lista com busca para escolher o time do coração (qualquer país; dá para digitar). */
export function TeamPicker({ value, onChange }: { value: FavTeam | null | undefined; onChange: (t: FavTeam | null) => void }) {
  const { t, lang } = useI18n();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const region = getLocales()[0]?.regionCode;
  const results = useMemo(() => searchTeams(q, lang, region), [q, lang, region]);
  const exact = results.some((r) => norm(teamName(r, lang)) === norm(q));
  const pick = (team: FavTeam | null) => {
    onChange(team);
    setOpen(false);
    setQ('');
  };

  return (
    <View>
      <Text style={{ color: c.ink, fontWeight: '600', fontSize: 14, marginBottom: 4 }}>{t('favTeam')}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('favTeam')}
        onPress={() => setOpen(true)}
        style={{ borderWidth: 1.5, borderColor: c.line, backgroundColor: c.bg, borderRadius: 10, paddingHorizontal: 12, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <Text style={{ fontSize: 22 }}>{value ? flag(value.cc) : '⚽'}</Text>
        <Text style={{ flex: 1, color: value ? c.ink : c.mut, fontSize: 16 }}>{value ? teamName(value, lang) : t('pickTeam')}</Text>
        <Text style={{ color: c.mut }}>›</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 12, paddingHorizontal: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <H2>{t('favTeam')}</H2>
            <Btn small kind="ghost" title={t('close')} onPress={() => setOpen(false)} />
          </View>
          <Field value={q} onChangeText={setQ} placeholder={t('searchTeam')} maxLength={40} autoFocus autoCorrect={false} />
          <ScrollView keyboardShouldPersistTaps="handled" style={{ marginTop: 8 }} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
            {!!q.trim() && !exact && (
              <Row onPress={() => pick(customTeam(q))} left="➕" text={t('useTeam', { name: q.trim() })} c={c} />
            )}
            {results.map((r) => (
              <Row key={r.id} onPress={() => pick(r)} left={flag(r.cc)} text={teamName(r, lang)} sub={r.id.startsWith('nt:') ? t('nationalTeam') : undefined} c={c} selected={value?.id === r.id} />
            ))}
            {!q.trim() && <P muted style={{ marginTop: 12 }}>{t('teamSearchHint')}</P>}
            {!!value && <Btn kind="ghost" title={t('noTeam')} onPress={() => pick(null)} style={{ marginTop: 16, alignSelf: 'flex-start' }} />}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function Row({ left, text, sub, onPress, c, selected }: { left: string; text: string; sub?: string; onPress: () => void; c: ReturnType<typeof useColors>; selected?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={text} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: c.line }}>
      <Text style={{ fontSize: 22, width: 30, textAlign: 'center' }}>{left}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.ink, fontSize: 16, fontWeight: selected ? '800' : '500' }}>{text}</Text>
        {!!sub && <Text style={{ color: c.mut, fontSize: 12 }}>{sub}</Text>}
      </View>
      {selected && <Text style={{ color: c.ink }}>✓</Text>}
    </Pressable>
  );
}
