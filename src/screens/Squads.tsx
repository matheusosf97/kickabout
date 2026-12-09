import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { createSquad, deleteSquad, leaveSquad, updateSquad, useSquads } from '../data';
import { useI18n } from '../i18n';
import type { Squad } from '../types';
import { Avatar, Btn, Card, Field, H2, P, Row, useColors, useToast } from '../ui';
import { useG } from './GroupScreen';

/** Panelinhas: amigos que querem cair no mesmo time no sorteio. Cada pessoa fica em uma só por grupo. */
export function Squads() {
  const g = useG();
  const { t } = useI18n();
  const c = useColors();
  const toast = useToast();
  const squads = useSquads(g.gid);
  const [edit, setEdit] = useState<{ id: string | null; name: string; members: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const mine = squads.find((s) => s.members.includes(g.me));
  const squadOf = (u: string, except: string | null) => squads.find((s) => s.id !== except && s.members.includes(u));
  const canManage = (s: Squad) => s.createdBy === g.me || g.isAdmin;

  const save = async () => {
    if (!edit || !edit.name.trim()) return;
    setBusy(true);
    try {
      if (edit.id) await updateSquad(g.gid, edit.id, { name: edit.name, members: edit.members });
      else await createSquad(g.gid, g.me, edit.name, edit.members);
      setEdit(null);
      toast(t('saved'));
    } catch {
      toast(t('saveError'));
    } finally {
      setBusy(false);
    }
  };
  const run = (fn: () => Promise<unknown>) => fn().catch(() => toast(t('saveError')));

  if (edit) {
    const ids = Object.keys(g.members).sort((a, b) => g.nameOf(a).localeCompare(g.nameOf(b)));
    return (
      <Card>
        <H2>{edit.id ? t('squadEdit') : t('squadNew')}</H2>
        <Field label={t('squadName')} value={edit.name} onChangeText={(name) => setEdit({ ...edit, name })} maxLength={30} />
        <Text style={{ color: c.ink, fontWeight: '600', marginTop: 12, marginBottom: 6 }}>{t('squadPick')}</Text>
        {ids.map((u) => {
          const other = squadOf(u, edit.id);
          const on = edit.members.includes(u);
          const locked = !!other || (!edit.id && u === g.me);
          return (
            <Pressable
              key={u}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: locked }}
              accessibilityLabel={g.nameOf(u)}
              disabled={locked}
              onPress={() => setEdit({ ...edit, members: on ? edit.members.filter((x) => x !== u) : edit.members.length < 11 ? [...edit.members, u] : edit.members })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, opacity: other ? 0.45 : 1 }}
            >
              <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: on ? c.green : c.line, backgroundColor: on ? c.green : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {on && <Text style={{ color: '#fff', fontWeight: '900' }}>✓</Text>}
              </View>
              <Avatar name={g.nameOf(u)} size={30} />
              <Text style={{ color: c.ink, flex: 1 }}>
                {g.nameOf(u)}
                {other ? <Text style={{ color: c.mut, fontSize: 12 }}> · {t('squadInOther', { name: other.name })}</Text> : null}
              </Text>
            </Pressable>
          );
        })}
        <Row style={{ marginTop: 12 }}>
          <Btn title={t('save')} loading={busy} disabled={!edit.name.trim() || edit.members.length < 2} onPress={save} />
          <Btn kind="ghost" title={t('cancel')} onPress={() => setEdit(null)} />
        </Row>
      </Card>
    );
  }

  return (
    <Card>
      <H2>{t('squadsTitle')}</H2>
      <P muted>{t('squadsHint')}</P>
      {squads.map((s) => (
        <View key={s.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line, gap: 6 }}>
          <Text style={{ color: c.ink, fontWeight: '800', fontSize: 16 }}>👥 {s.name}</Text>
          <Text style={{ color: c.mut }}>{s.members.map((u) => g.nameOf(u)).join(', ')}</Text>
          <Row>
            {canManage(s) && <Btn small kind="ghost" title={t('squadEdit')} onPress={() => setEdit({ id: s.id, name: s.name, members: s.members })} />}
            {canManage(s) && <Btn small kind="ghost" title={t('squadDelete')} onPress={() => run(() => deleteSquad(g.gid, s.id))} />}
            {s.members.includes(g.me) && s.createdBy !== g.me && <Btn small kind="ghost" title={t('squadLeave')} onPress={() => run(() => leaveSquad(g.gid, s.id, g.me))} />}
          </Row>
        </View>
      ))}
      {!mine && <Btn kind="ghost" title={`➕ ${t('squadNew')}`} onPress={() => setEdit({ id: null, name: '', members: [g.me] })} style={{ marginTop: 12, alignSelf: 'flex-start' }} />}
    </Card>
  );
}
