import * as QuickActions from 'expo-quick-actions';
import type { RouterAction } from 'expo-quick-actions/router';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { View } from 'react-native';

import { getDb } from '../db/database';
import { registerReceiptCleaner } from '../features/receipts/receiptStorage';
import { ThemeProvider, useTheme } from '../theme/theme';
import { SheetHost } from '../ui/Sheet';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Mở DB + chạy migration một lần, đồng bộ, trước khi vẽ UI (dữ liệu nhỏ nên rất nhanh).
// Font đã nhúng sẵn trong APK (plugin expo-font) nên không phải chờ tải font.
getDb();
registerReceiptCleaner();

function Shell() {
  const { colors, isDark } = useTheme();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  // Phím tắt giữ icon app. Một lệnh native nhỏ, chạy sau khi vẽ xong nên không làm chậm lúc mở app.
  useEffect(() => {
    QuickActions.setItems<RouterAction>([{ id: 'quick-add', title: 'Thêm khoản chi', icon: 'quick_add', params: { href: '/quick' } }]).catch(() => {});
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }} onLayout={() => SplashScreen.hideAsync().catch(() => {})}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'fade_from_bottom',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
        <Stack.Screen name="trip/new" />
        <Stack.Screen name="trip/[id]/index" />
        <Stack.Screen name="trip/[id]/expense" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="quick" options={{ animation: 'fade' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="guide" />
      </Stack>
      {/* Mọi tờ trượt (Sheet) được vẽ ở đây, trên mọi màn hình — không dùng Modal. */}
      <SheetHost />
    </View>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <Shell />
    </ThemeProvider>
  );
}
