import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { getSetting, setSetting } from '../db/repo';
import { BankSettings } from '../features/settings/BankSettings';
import { ReceiptStorage } from '../features/settings/ReceiptStorage';
import { font, radius, useTheme, type ThemeMode } from '../theme/theme';
import { Card, IconButton, Pressy, Section } from '../ui/controls';
import { Header } from '../ui/Header';
import { Icon, type IconName } from '../ui/Icon';
import { Logo } from '../ui/Logo';
import { Segmented } from '../ui/Segmented';
import { T } from '../ui/Text';

function Row({ icon, title, sub, onPress }: { icon: IconName; title: string; sub?: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressy onPress={onPress} scaleTo={0.98} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 }}>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="label" style={{ fontSize: 15 }}>
          {title}
        </T>
        {sub ? (
          <T v="small" style={{ marginTop: 2 }}>
            {sub}
          </T>
        ) : null}
      </View>
      <Icon name="chev" size={18} color={colors.dim} />
    </Pressy>
  );
}

export default function SettingsScreen() {
  const { colors, mode, setMode } = useTheme();
  const [myName, setMyName] = useState(() => getSetting('myName') ?? 'Tôi');

  const saveName = () => {
    const n = myName.trim();
    if (n) setSetting('myName', n);
    else setMyName(getSetting('myName') ?? 'Tôi');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header left={<IconButton name="back" label="Quay lại" onPress={() => router.back()} />} title="Cài đặt" />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Section title="Giao diện" />
        <Segmented<ThemeMode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'dark', label: 'Tối' },
            { value: 'light', label: 'Sáng' },
            { value: 'system', label: 'Theo máy' },
          ]}
        />

        <Section title="Tên của bạn (người cầm quỹ)" style={{ marginTop: 26 }} />
        <TextInput
          value={myName}
          onChangeText={setMyName}
          onBlur={saveName}
          onSubmitEditing={saveName}
          placeholder="Tôi"
          placeholderTextColor={colors.dim}
          style={{
            height: 52,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.line2,
            backgroundColor: colors.surface,
            color: colors.text,
            paddingHorizontal: 16,
            fontFamily: font.medium,
            fontSize: 16,
          }}
        />
        <T v="small" style={{ marginTop: 6 }}>
          Dùng làm tên mặc định khi tạo chuyến mới.
        </T>

        <BankSettings />
        <ReceiptStorage />

        <Section title="Khác" style={{ marginTop: 26 }} />
        <Card style={{ paddingHorizontal: 14 }}>
          <Row icon="help" title="Hướng dẫn sử dụng" sub="Cách ghi chi, thu cọc và xem tổng kết" onPress={() => router.push('/guide')} />
          <View style={{ height: 1, backgroundColor: colors.line }} />
          <Row icon="sparkle" title="Xem lại giới thiệu" sub="4 trang giới thiệu lúc mở app lần đầu" onPress={() => router.push('/onboarding')} />
        </Card>

        <View style={{ alignItems: 'center', marginTop: 40, gap: 10 }}>
          <Logo size={28} gap={3} />
          <T v="label">Chia tiền nhóm</T>
          <T v="small" align="center">
            Phiên bản {Constants.expoConfig?.version ?? '1.0.0'} · chạy offline, dữ liệu nằm trên máy bạn.{'\n'}Mỗi khoản chi chia đều, tính tới từng đồng.
          </T>
        </View>
      </ScrollView>

    </View>
  );
}
