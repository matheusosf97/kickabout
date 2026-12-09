import React, { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { deleteMessage, reportMessage, sendMessage, setBlocked, useMessages, useMyPrefs } from '../data';
import type { Message } from '../types';
import { useI18n } from '../i18n';
import { Btn, Card, H2, P, useColors, useToast, brand } from '../ui';
import { useG } from './GroupScreen';

export function ChatTab() {
  const g = useG();
  const { t, locale, lang } = useI18n();
  const c = useColors();
  const toast = useToast();
  const all = useMessages(g.gid);
  const prefs = useMyPrefs(g.me);
  const blocked = prefs.blocked ?? [];
  const msgs = all.filter((m) => !blocked.includes(m.uid));
  const [text, setText] = useState('');
  const [sel, setSel] = useState<Message | null>(null);
  // mensagens em que a pessoa pediu para ver o original
  const [orig, setOrig] = useState<Set<string>>(new Set());
  const toggleOrig = (id: string) =>
    setOrig((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setSel(null);
    try {
      await fn();
      if (ok) toast(ok);
    } catch {
      toast(t('saveError'));
    }
  };

  const send = async () => {
    const v = text.trim();
    if (!v) return;
    setText('');
    try {
      await sendMessage(g.gid, g.me, g.nameOf(g.me), v);
    } catch {
      setText(v);
      toast(t('saveError'));
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 150 : 0}>
      <FlatList
        inverted
        data={msgs}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 12, gap: 8, flexGrow: 1 }}
        ListEmptyComponent={
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', transform: [{ scaleY: -1 }] }}>
            <P muted>{t('noMessages')}</P>
          </View>
        }
        renderItem={({ item: m }) => {
          const mine = m.uid === g.me;
          return (
            <Pressable
              onLongPress={() => setSel(m)}
              delayLongPress={350}
              accessibilityHint={t('holdHint')}
              style={{
                alignSelf: mine ? 'flex-end' : 'flex-start',
                maxWidth: '82%',
                backgroundColor: mine ? brand.green : c.card,
                borderColor: mine ? brand.green : c.line,
                borderWidth: 1,
                borderRadius: 14,
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: mine ? '#ffffffc0' : c.mut }}>
                {mine ? t('you').charAt(0).toUpperCase() + t('you').slice(1) : g.nameOf(m.uid) !== '—' ? g.nameOf(m.uid) : m.name} ·{' '}
                {new Date(m.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
              </Text>
              {(() => {
                const tx = !mine && prefs.translateChat ? m.tr?.[lang] : undefined;
                const showOrig = !tx || orig.has(m.id);
                return (
                  <>
                    <Text style={{ color: mine ? '#fff' : c.ink, fontSize: 16 }}>{showOrig ? m.text : tx}</Text>
                    {!!tx && (
                      <Pressable accessibilityRole="button" onPress={() => toggleOrig(m.id)} hitSlop={8}>
                        <Text style={{ color: c.mut, fontSize: 12, marginTop: 4 }}>
                          🌐 {showOrig ? t('showTranslation') : `${t('translated')} · ${t('showOriginal')}`}
                        </Text>
                      </Pressable>
                    )}
                  </>
                );
              })()}
            </Pressable>
          );
        }}
      />
      <Text style={{ color: c.mut, fontSize: 12, textAlign: 'center', paddingBottom: 4 }}>{t('holdHint')}</Text>
      <Modal visible={!!sel} transparent animationType="fade" onRequestClose={() => setSel(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'flex-end', padding: 16 }} onPress={() => setSel(null)}>
          {sel && (
            <Card style={{ gap: 8 }}>
              <H2>{t('msgOptions')}</H2>
              <P muted>“{sel.text.slice(0, 120)}”</P>
              {sel.uid !== g.me && <Btn kind="ghost" title={t('report')} onPress={() => act(() => reportMessage(g.gid, sel, g.me), t('reported'))} />}
              {sel.uid !== g.me && (
                <Btn kind="ghost" title={t('blockUser', { name: g.nameOf(sel.uid) })} onPress={() => act(() => setBlocked(g.me, sel.uid, true, g.nameOf(sel.uid)), t('blocked'))} />
              )}
              {(sel.uid === g.me || g.isAdmin) && <Btn kind="danger" title={t('deleteMsg')} onPress={() => act(() => deleteMessage(g.gid, sel.id))} />}
              <Btn kind="ghost" title={t('cancel')} onPress={() => setSel(null)} style={{ borderWidth: 0 }} />
            </Card>
          )}
        </Pressable>
      </Modal>
      <View style={{ flexDirection: 'row', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.card }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('typeMessage')}
          placeholderTextColor={c.mut}
          maxLength={1000}
          multiline
          style={{ flex: 1, borderWidth: 1.5, borderColor: c.line, borderRadius: 12, paddingHorizontal: 12, paddingTop: 10, minHeight: 46, maxHeight: 120, fontSize: 16, color: c.ink, backgroundColor: c.bg }}
        />
        <Btn title={t('send')} onPress={send} disabled={!text.trim()} />
      </View>
    </KeyboardAvoidingView>
  );
}
