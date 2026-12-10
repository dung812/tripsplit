import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import { getSetting, setSetting } from '../db/repo';
import { dark, light, type Palette } from './tokens';

export type Colors = Palette;
export { font, motion, radius, space } from './tokens';

export type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeValue {
  colors: Colors;
  isDark: boolean;
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeValue>({
  colors: dark,
  isDark: true,
  mode: 'dark',
  setMode: () => {},
});

function readMode(): ThemeMode {
  const v = getSetting('theme');
  return v === 'light' || v === 'system' || v === 'dark' ? v : 'dark';
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  // Đọc đồng bộ từ SQLite ngay lần render đầu => không bị nháy sai màu lúc mở app.
  const [mode, setModeState] = useState<ThemeMode>(readMode);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    setSetting('theme', m);
  }, []);

  const value = useMemo<ThemeValue>(() => {
    const isDark = mode === 'system' ? system !== 'light' : mode === 'dark';
    return { colors: isDark ? dark : light, isDark, mode, setMode };
  }, [mode, system, setMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}

/** Màu avatar của thành viên: người cầm quỹ màu ngà, bạn bè xoay vòng bảng màu theo thứ tự. */
export function memberHue(c: Colors, index: number, isTreasurer: boolean): string {
  if (isTreasurer) return c.holderHue;
  return c.hues[(Math.max(index, 1) - 1) % c.hues.length];
}
