/**
 * Design tokens — "Sổ cái lặng" (Quiet Ledger).
 * Nền mực tối, viền mảnh, MỘT màu nhấn vàng nghệ; xanh lá dịu = hoàn lại, san hô = bù/đóng thêm.
 * Số tiền dùng serif (Fraunces), chữ giao diện dùng Be Vietnam Pro.
 */

export interface Palette {
  bg: string; // ink0 – nền màn hình
  bgRaised: string; // ink1 – nền tờ (sheet), thanh dưới
  surface: string; // ink2 – thẻ
  surface2: string; // ink3 – ô nhập, nút phụ
  surface3: string; // ink4 – viên ngọc tab, rãnh
  line: string;
  line2: string;
  text: string;
  mist: string; // chữ phụ
  dim: string; // chữ rất mờ
  accent: string;
  accentSoft: string;
  accentInk: string; // chữ trên nền vàng
  accentGrad: [string, string];
  heroGrad: [string, string];
  positive: string;
  positiveSoft: string;
  positiveGrad: [string, string];
  negative: string;
  negativeSoft: string;
  danger: string;
  backdrop: string;
  /** Màu avatar cho bạn bè (theo thứ tự trong chuyến). */
  hues: string[];
  /** Màu avatar người cầm quỹ. */
  holderHue: string;
  avatarInk: string;
}

export const dark: Palette = {
  bg: '#0B0D12',
  bgRaised: '#10141C',
  surface: '#151A23',
  surface2: '#1D2430',
  surface3: '#273041',
  line: 'rgba(255,255,255,0.07)',
  line2: 'rgba(255,255,255,0.12)',
  text: '#F3EEE4',
  mist: '#8E97A8',
  dim: '#5B6475',
  accent: '#F2B84B',
  accentSoft: 'rgba(242,184,75,0.14)',
  accentInk: '#1A1306',
  accentGrad: ['#F7C766', '#EFAE35'],
  heroGrad: ['#1B2130', '#12161F'],
  positive: '#7BDDB0',
  positiveSoft: 'rgba(123,221,176,0.14)',
  positiveGrad: ['#8FE6BC', '#6CCFA0'],
  negative: '#FF8468',
  negativeSoft: 'rgba(255,132,104,0.14)',
  danger: '#FF6B6B',
  backdrop: 'rgba(0,0,0,0.6)',
  hues: ['#9CC4F2', '#B8A9F0', '#8FE0C0', '#F5B58A', '#F2A7A0', '#C8E08A', '#8FD3E0'],
  holderHue: '#F3EEE4',
  avatarInk: '#10131A',
};

/** Giao diện sáng "giấy" – dùng khi người dùng chọn Sáng. */
export const light: Palette = {
  bg: '#F4F0E8',
  bgRaised: '#FBF8F1',
  surface: '#FFFDF8',
  surface2: '#EFEAE0',
  surface3: '#E2DCCF',
  line: 'rgba(26,28,34,0.08)',
  line2: 'rgba(26,28,34,0.14)',
  text: '#1A1C22',
  mist: '#6B6F7A',
  dim: '#9A9DA6',
  accent: '#C98A1E',
  accentSoft: 'rgba(201,138,30,0.14)',
  accentInk: '#1A1306',
  accentGrad: ['#F7C766', '#EFAE35'],
  heroGrad: ['#FFFDF8', '#F3EDE1'],
  positive: '#23855A',
  positiveSoft: 'rgba(35,133,90,0.12)',
  positiveGrad: ['#6CCFA0', '#3FB07F'],
  negative: '#C4492B',
  negativeSoft: 'rgba(196,73,43,0.12)',
  danger: '#C93636',
  backdrop: 'rgba(0,0,0,0.35)',
  hues: ['#5E93D6', '#8A76DA', '#3DB38A', '#E08A50', '#D9706A', '#8DAF3E', '#3FA6B8'],
  holderHue: '#1A1C22',
  avatarInk: '#FFFDF8',
};

/**
 * Font nhúng sẵn vào APK (plugin expo-font) => không tải lúc mở app.
 * Trên Android tên font = tên file.
 */
export const font = {
  regular: 'BeVietnamPro-Regular',
  medium: 'BeVietnamPro-Medium',
  semibold: 'BeVietnamPro-SemiBold',
  bold: 'BeVietnamPro-Bold',
  serif: 'Fraunces-Regular',
  serifMedium: 'Fraunces-Medium',
  serifItalic: 'Fraunces-MediumItalic',
} as const;

export const radius = { xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 28, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;

/** Nhịp chuyển động (ms). */
export const motion = {
  press: 90,
  fast: 180,
  base: 320,
  count: 600,
  stagger: 70,
  rise: 18,
  spring: { damping: 20, stiffness: 260, mass: 1 },
} as const;
