import React, { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { sendMessage, useMessages } from '../data';
import { useI18n } from '../i18n';
import { Btn, P, useColors, useToast, brand } from '../ui';
import { useG } from './GroupScreen';

export function ChatTab() {
  const g = useG();
  const { t, locale } = useI18n();
  const c = useColors();
  const toast = useToast();
  const msgs = useMessages(g.gid);
  const [text, setText] = useState('');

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
            <View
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
              <Text style={{ color: mine ? '#fff' : c.ink, fontSize: 16 }}>{m.text}</Text>
            </View>
          );
        }}
      />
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
