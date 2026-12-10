import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLiveQuery } from '../../db/live';
import { createTrip, getSetting, listFriends, removeFriendSuggestion } from '../../db/repo';
import { ConfirmSheet } from '../../features/trip/PromptSheet';
import { dateKey, formatKey, keyToNoonMs, todayKey } from '../../domain/dates';
import { digitsToAmount, formatVND } from '../../domain/money';
import { font, radius, useTheme } from '../../theme/theme';
import { AmountField } from '../../ui/AmountField';
import { Avatar } from '../../ui/Avatar';
import { Button, Chip, IconButton, Section, Toggle } from '../../ui/controls';
import { Header } from '../../ui/Header';
import { haptic } from '../../ui/haptics';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';

export default function NewTripScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const saved = useLiveQuery(() => listFriends());

  const [name, setName] = useState('');
  const [startKey, setStartKey] = useState(todayKey());
  const [depositDigits, setDepositDigits] = useState('2000');
  const [thousands, setThousands] = useState(true);
  const [recordDeposits, setRecordDeposits] = useState(true);
  const [myName, setMyName] = useState(() => getSetting('myName') || 'Tôi');
  const [extra, setExtra] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [newPerson, setNewPerson] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [removeName, setRemoveName] = useState<string | null>(null);

  const people = useMemo(() => {
    const lower = new Set(saved.map((s) => s.toLowerCase()));
    return [...saved, ...extra.filter((e) => !lower.has(e.toLowerCase()))];
  }, [saved, extra]);

  const deposit = digitsToAmount(depositDigits, thousands);
  const toggle = (p: string) => setSelected((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

  const addPerson = () => {
    const n = newPerson.trim();
    if (!n) return;
    haptic.select();
    const existing = people.find((p) => p.toLowerCase() === n.toLowerCase());
    if (existing) {
      if (!selected.includes(existing)) setSelected((c) => [...c, existing]);
    } else {
      setExtra((c) => [...c, n]);
      setSelected((c) => [...c, n]);
    }
    setNewPerson('');
  };

  const pickDate = () => {
    if (Platform.OS !== 'android') return;
    DateTimePickerAndroid.open({
      value: new Date(keyToNoonMs(startKey)),
      mode: 'date',
      onChange: (ev, date) => {
        if (ev.type === 'set' && date) setStartKey(dateKey(date.getTime()));
      },
    });
  };

  const duplicateMe = selected.some((s) => s.toLowerCase() === myName.trim().toLowerCase());
  const canCreate = name.trim().length > 0 && myName.trim().length > 0 && !duplicateMe;

  const create = () => {
    if (!canCreate) return;
    try {
      const id = createTrip({
        name,
        startDate: startKey,
        defaultDeposit: deposit,
        treasurerName: myName,
        friendNames: selected,
        recordDeposits: recordDeposits && deposit > 0,
      });
      haptic.success();
      router.replace(`/trip/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Đã có lỗi xảy ra');
    }
  };

  const input = {
    height: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: 16,
    fontFamily: font.medium,
    fontSize: 16,
  } as const;

  const order = [myName.trim() || 'Tôi', ...selected];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header left={<IconButton name="back" label="Quay lại" onPress={() => router.back()} />} title="Chuyến mới" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Section title="Tên chuyến" />
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="VD: Chuyến cuối tuần"
          placeholderTextColor={colors.dim}
          autoFocus
          style={{ ...input, height: 60, fontFamily: font.serifMedium, fontSize: 22 }}
        />
        <View style={{ flexDirection: 'row', marginTop: 12 }}>
          <Chip label={`Bắt đầu ${formatKey(startKey)}`} icon="cal" onPress={pickDate} />
        </View>

        <Section title="Thành viên" style={{ marginTop: 26 }} right={<T v="small">{order.length} người</T>} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <Avatar name={myName || 'Tôi'} index={0} isTreasurer size={40} />
          <TextInput value={myName} onChangeText={setMyName} placeholder="Tên của bạn" placeholderTextColor={colors.dim} style={{ ...input, flex: 1, height: 48 }} />
          <View style={{ backgroundColor: colors.accentSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
            <T style={{ fontFamily: font.bold, fontSize: 11, color: colors.accent }}>Cầm quỹ</T>
          </View>
        </View>
        {people.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {people.map((p) => (
              <Chip key={p} label={p} selected={selected.includes(p)} icon={selected.includes(p) ? 'check' : undefined} onPress={() => toggle(p)} onLongPress={saved.includes(p) ? () => setRemoveName(p) : undefined} />
            ))}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <TextInput
            value={newPerson}
            onChangeText={setNewPerson}
            placeholder="Thêm bạn đi cùng"
            placeholderTextColor={colors.dim}
            onSubmitEditing={addPerson}
            blurOnSubmit={false}
            returnKeyType="done"
            style={{ ...input, flex: 1, height: 48 }}
          />
          <Pressable
            onPress={addPerson}
            accessibilityLabel="Thêm người"
            style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon name="plus" size={22} color={colors.accent} strokeWidth={2.4} />
          </Pressable>
        </View>
        {duplicateMe ? (
          <T v="small" color={colors.danger} style={{ marginTop: 8 }}>
            Tên bạn bè trùng với tên người cầm quỹ.
          </T>
        ) : null}

        <Section title="Cọc mỗi người" style={{ marginTop: 26 }} />
        <AmountField digits={depositDigits} onChangeDigits={setDepositDigits} thousands={thousands} onChangeThousands={setThousands} size="md" label="Mỗi bạn đưa cho bạn" />
        <Toggle label={`Ghi nhận luôn cọc ${deposit > 0 ? formatVND(deposit) : ''} cho từng bạn`} value={recordDeposits} onChange={setRecordDeposits} />
        {error ? (
          <T v="small" color={colors.danger}>
            {error}
          </T>
        ) : null}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 + insets.bottom, borderTopWidth: 1, borderTopColor: colors.line }}>
        <Button title={canCreate ? `Tạo chuyến · ${order.length} người` : 'Nhập tên chuyến'} onPress={create} disabled={!canCreate} />
      </View>
      <ConfirmSheet visible={removeName !== null} title="Xóa khỏi gợi ý?" message={`“${removeName ?? ''}” sẽ không còn hiện khi tạo chuyến mới. Dữ liệu chuyến cũ vẫn giữ nguyên.`} confirm="Xóa khỏi gợi ý" onClose={() => setRemoveName(null)} onConfirm={() => { if (removeName) removeFriendSuggestion(removeName); setRemoveName(null); }} />
    </View>
  );
}
