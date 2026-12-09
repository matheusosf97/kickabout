import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useI18n } from '../i18n';
import { Btn, Field, Row } from '../ui';

/** Data e hora: seletor nativo no celular, campos de texto na web. */
export function WhenPicker({ value, onChange }: { value: Date; onChange: (d: Date) => void }) {
  const { t, locale } = useI18n();
  const [show, setShow] = useState<'date' | 'time' | null>(null);
  const pad = (n: number) => String(n).padStart(2, '0');

  if (Platform.OS === 'web')
    return (
      <Row>
        <View style={{ flex: 1, minWidth: 140 }}>
          <Field
            label={t('date')}
            defaultValue={`${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`}
            placeholder="YYYY-MM-DD"
            onChangeText={(v) => {
              const [y, m, d] = v.split('-').map(Number);
              if (y && m && d) onChange(new Date(y, m - 1, d, value.getHours(), value.getMinutes()));
            }}
          />
        </View>
        <View style={{ flex: 1, minWidth: 100 }}>
          <Field
            label={t('time')}
            defaultValue={`${pad(value.getHours())}:${pad(value.getMinutes())}`}
            placeholder="20:00"
            onChangeText={(v) => {
              const [h, mi] = v.split(':').map(Number);
              if (!isNaN(h) && !isNaN(mi)) onChange(new Date(value.getFullYear(), value.getMonth(), value.getDate(), h, mi));
            }}
          />
        </View>
      </Row>
    );

  return (
    <View>
      <Row style={{ marginTop: 10 }}>
        <Btn kind="ghost" title={`📅 ${value.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: 'short' })}`} onPress={() => setShow('date')} />
        <Btn kind="ghost" title={`🕗 ${value.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}`} onPress={() => setShow('time')} />
      </Row>
      {show && (
        <DateTimePicker
          value={value}
          mode={show}
          is24Hour
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_e, d) => {
            if (Platform.OS !== 'ios') setShow(null);
            if (d) onChange(d);
          }}
        />
      )}
      {show && Platform.OS === 'ios' && <Btn small title="OK" onPress={() => setShow(null)} style={{ alignSelf: 'flex-end' }} />}
    </View>
  );
}
