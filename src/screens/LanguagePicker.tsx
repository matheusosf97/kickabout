import React from 'react';
import { View } from 'react-native';
import { LANGS, Lang, useI18n } from '../i18n';
import { P, Segmented } from '../ui';

export function LanguagePicker() {
  const { t, lang, setLang } = useI18n();
  return (
    <View style={{ gap: 8 }}>
      <P muted>{t('language')}</P>
      <Segmented<Lang> value={lang} onChange={setLang} options={(Object.keys(LANGS) as Lang[]).map((v) => ({ v, label: LANGS[v] }))} />
    </View>
  );
}
