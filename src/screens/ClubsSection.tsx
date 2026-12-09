import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { User } from 'firebase/auth';
import { createClub, useMyClubs } from '../clubs';
import { useI18n } from '../i18n';
import { Avatar, Btn, Card, Field, H2, P, Row, useColors, useToast } from '../ui';
import { FormatPicker } from './common';
import { recordText } from './ClubScreen';

/** "Meus times" na tela inicial: times fixos para amistosos contra outros times. */
export function ClubsSection({ user, onOpen, onExplore }: { user: User; onOpen: (cid: string) => void; onExplore: () => void }) {
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const clubs = useMyClubs(user.uid);
  const [form, setForm] = useState<{ name: string; city: string; format: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!form?.name.trim()) return;
    setBusy(true);
    try {
      const cid = await createClub(user.uid, form.name, form);
      setForm(null);
      onOpen(cid);
    } catch {
      toast(t('saveError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ marginTop: 8 }}>
      <Text style={{ color: c.ink, fontSize: 22, fontWeight: '800', marginBottom: 4 }}>🛡️ {t('myClubs')}</Text>
      <P muted style={{ marginBottom: 10 }}>{t('myClubsHint')}</P>
      {(clubs ?? []).map((x) => (
        <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={x.name} onPress={() => onOpen(x.id)}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar name={x.name} size={46} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.ink, fontSize: 18, fontWeight: '800' }}>{x.name}</Text>
              <P muted>{[x.members.length === 1 ? t('members1') : t('members', { n: x.members.length }), recordText(x.record, t)].join(' · ')}</P>
            </View>
            <Text style={{ color: c.mut, fontSize: 22 }}>›</Text>
          </Card>
        </Pressable>
      ))}
      {form ? (
        <Card>
          <H2>{t('createClub')}</H2>
          <Field label={t('clubName')} value={form.name} onChangeText={(name) => setForm({ ...form, name })} maxLength={40} placeholder={t('clubNamePh')} />
          <Field label={t('clubCity')} value={form.city} onChangeText={(city) => setForm({ ...form, city })} maxLength={60} />
          <FormatPicker value={form.format} onChange={(format) => setForm({ ...form, format })} />
          <Row style={{ marginTop: 14 }}>
            <Btn title={t('create')} kind="accent" onPress={create} loading={busy} disabled={!form.name.trim()} />
            <Btn title={t('cancel')} kind="ghost" onPress={() => setForm(null)} />
          </Row>
        </Card>
      ) : (
        <Row style={{ marginBottom: 20 }}>
          <Btn title={t('createClub')} kind="ghost" onPress={() => setForm({ name: '', city: '', format: 7 })} style={{ flexGrow: 1 }} />
          <Btn title={`⚔️ ${t('clubsNearTitle')}`} kind="ghost" onPress={onExplore} style={{ flexGrow: 1 }} />
        </Row>
      )}
    </View>
  );
}
