import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { font, useTheme } from '../theme/theme';
import { Avatar } from '../ui/Avatar';
import { CategoryTile } from '../ui/CategoryTile';
import { Icon } from '../ui/Icon';
import { T } from '../ui/Text';

/** Hình minh họa dựng bằng chính các thành phần của app, trong khung 350 × 372. */
export const ILL_W = 350;
export const ILL_H = 372;

const DEMO = [
  { name: 'Tôi', i: 0, t: true },
  { name: 'An', i: 1, t: false },
  { name: 'Bình', i: 2, t: false },
  { name: 'Chi', i: 3, t: false },
];

/** Lơ lửng nhẹ (±3 px), mỗi mảnh lệch pha. */
function Float({ x, y, rot = 0, phase = 0, children, style }: { x: number; y: number; rot?: number; phase?: number; children: React.ReactNode; style?: ViewStyle }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    v.value = withDelay(
      phase * 260,
      withRepeat(withSequence(withTiming(-3, { duration: 1700, easing: Easing.inOut(Easing.sin) }), withTiming(3, { duration: 1700, easing: Easing.inOut(Easing.sin) })), -1, true),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: v.value }, { rotate: `${rot}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', left: x, top: y }, style, a]}>{children}</Animated.View>;
}

function Glow() {
  const { colors } = useTheme();
  return (
    <>
      <Svg width={ILL_W} height={ILL_H} style={{ position: 'absolute' }}>
        <Defs>
          <RadialGradient id="g" cx="50%" cy="46%" rx="45%" ry="40%">
            <Stop offset="0" stopColor={colors.accent} stopOpacity={0.16} />
            <Stop offset="1" stopColor={colors.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={ILL_W} height={ILL_H} fill="url(#g)" />
      </Svg>
      {[300, 200].map((d) => (
        <View
          key={d}
          style={{ position: 'absolute', left: ILL_W / 2 - d / 2, top: ILL_H * 0.46 - d / 2, width: d, height: d, borderRadius: d / 2, borderWidth: 1, borderColor: colors.line }}
        />
      ))}
    </>
  );
}

function Coin({ size }: { size: number }) {
  return (
    <LinearGradient colors={['#FFD98A', '#EFAE35', '#C98A1E']} start={{ x: 0.2, y: 0.1 }} end={{ x: 0.9, y: 1 }} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="coin" size={size * 0.62} color="#3A2806" strokeWidth={1.8} />
    </LinearGradient>
  );
}

function Pill({ text, color, bg }: { text: string; color?: string; bg?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, backgroundColor: bg ?? colors.surface2, borderWidth: 1, borderColor: colors.line2 }}>
      <T style={{ fontFamily: font.semibold, fontSize: 11.5, color: color ?? colors.mist }} numberOfLines={1}>
        {text}
      </T>
    </View>
  );
}

export function Ill1() {
  const { colors } = useTheme();
  return (
    <>
      <Glow />
      <Float x={22} y={26} phase={1}>
        <Pill text="07:30 · hôm nay" />
      </Float>
      <Float x={176} y={30} rot={4} phase={2}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 7, paddingRight: 12, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line2 }}>
          <CategoryTile title="Highland" size={30} />
          <T v="label" style={{ fontSize: 12.5 }}>
            Highland
          </T>
        </View>
      </Float>
      <Float x={42} y={98} rot={-3}>
        <LinearGradient colors={colors.heroGrad} style={{ width: 266, borderRadius: 24, borderWidth: 1, borderColor: `${colors.accent}77`, paddingHorizontal: 18, paddingVertical: 15 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="cap" style={{ fontSize: 9.5 }}>
              Số tiền
            </T>
            <View style={{ backgroundColor: colors.accentSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
              <T style={{ fontFamily: font.bold, fontSize: 10.5, color: colors.accent }}>nghìn</T>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
            <T v="num" size={44}>
              238.000
            </T>
            <View style={{ width: 2.5, height: 34, backgroundColor: colors.accent, borderRadius: 2, marginLeft: 5 }} />
            <T v="num" size={19} color={colors.mist} style={{ marginLeft: 8 }}>
              ₫
            </T>
          </View>
        </LinearGradient>
      </Float>
      <Float x={56} y={252} rot={2} phase={3}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, paddingHorizontal: 14, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line2 }}>
          {DEMO.map((m) => (
            <Avatar key={m.name} name={m.name} index={m.i} isTreasurer={m.t} size={32} off={m.name === 'Bình'} />
          ))}
          <T v="small" style={{ fontSize: 11.5 }}>
            trừ Bình
          </T>
        </View>
      </Float>
      <Float x={282} y={214} phase={2}>
        <Coin size={46} />
      </Float>
      <Float x={24} y={226} phase={4} style={{ opacity: 0.8 }}>
        <Coin size={24} />
      </Float>
      <Float x={302} y={302} phase={1} style={{ opacity: 0.5 }}>
        <Coin size={16} />
      </Float>
    </>
  );
}

export function Ill2() {
  const { colors } = useTheme();
  const xs = [56, 136, 214, 294];
  const on = [true, false, true, false];
  return (
    <>
      <Glow />
      <Svg width={ILL_W} height={ILL_H} style={{ position: 'absolute' }}>
        {xs.map((x, k) =>
          on[k] ? (
            <Path key={x} d={`M175 172 C175 205,${x} 200,${x} 226`} stroke={colors.accent} strokeWidth={2} fill="none" strokeLinecap="round" />
          ) : (
            <Path key={x} d={`M175 172 C175 200,${x} 196,${x} 212`} stroke={colors.line2} strokeWidth={1.5} fill="none" strokeDasharray="3 5" />
          ),
        )}
      </Svg>
      <Float x={77} y={30} rot={-2}>
        <View style={{ width: 196, backgroundColor: '#FBF8F1', borderTopLeftRadius: 14, borderTopRightRadius: 14, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: '#F5B58A44', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="bowl" size={16} color="#C2652B" />
            </View>
            <T style={{ fontFamily: font.bold, fontSize: 13, color: '#1A1C22' }}>Cơm Nhật</T>
          </View>
          <View style={{ height: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#1A1C2244', marginVertical: 10 }} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T style={{ fontFamily: font.regular, fontSize: 11, color: '#6B6F7A' }}>19:00 · 13/11</T>
            <T style={{ fontFamily: font.regular, fontSize: 11, color: '#6B6F7A' }}>2 người</T>
          </View>
          <T v="num" size={28} color="#1A1C22" style={{ marginTop: 2 }}>
            595.000
          </T>
          <Svg width={196} height={8} style={{ position: 'absolute', bottom: -8, left: 0 }}>
            <Path d={Array.from({ length: 17 }, (_, i) => `M${i * 12} 0 L${i * 12 + 6} 8 L${i * 12 + 12} 0`).join(' ') + ' Z'} fill="#FBF8F1" />
          </Svg>
        </View>
      </Float>
      {DEMO.map((m, k) => (
        <React.Fragment key={m.name}>
          <View style={{ position: 'absolute', left: xs[k] - 26, top: 230 }}>
            <Avatar name={m.name} index={m.i} isTreasurer={m.t} size={52} off={!on[k]} />
          </View>
          <View style={{ position: 'absolute', left: xs[k] - 40, top: 294, width: 80, alignItems: 'center' }}>
            {on[k] ? <Pill text="297.500" color={colors.accent} bg={colors.accentSoft} /> : <Pill text="không ăn" color={colors.dim} bg="transparent" />}
          </View>
        </React.Fragment>
      ))}
    </>
  );
}

export function Ill3() {
  const { colors } = useTheme();
  const rows = [
    { m: DEMO[1], amt: '1.769.667', cap: 'hoàn lại', c: colors.positive },
    { m: DEMO[2], amt: '1.551.500', cap: 'hoàn lại', c: colors.positive },
    { m: DEMO[3], amt: '1.769.667', cap: 'hoàn lại', c: colors.positive },
    { m: DEMO[0], amt: '527.834', cap: 'bù thêm', c: colors.negative },
  ];
  return (
    <>
      <Glow />
      <Float x={44} y={34} rot={-2}>
        <View style={{ width: 262, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line2 }}>
          {rows.map((r, k) => (
            <View key={r.m.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: k ? 1 : 0, borderTopColor: colors.line }}>
              <Avatar name={r.m.name} index={r.m.i} isTreasurer={r.m.t} size={32} />
              <T v="label" style={{ fontSize: 13.5 }}>
                {r.m.name}
              </T>
              <View style={{ marginLeft: 'auto', alignItems: 'flex-end' }}>
                <T v="num" size={17} color={r.c}>
                  {r.amt}
                </T>
                <T style={{ fontFamily: font.regular, fontSize: 10, color: r.c, opacity: 0.8 }}>{r.cap}</T>
              </View>
            </View>
          ))}
        </View>
      </Float>
      <Float x={250} y={268} rot={10} phase={2}>
        <View style={{ width: 78, height: 78, borderRadius: 39, borderWidth: 1.5, borderColor: colors.positive, backgroundColor: colors.bgRaised, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={24} color={colors.positive} strokeWidth={2.4} />
          <T style={{ fontFamily: font.bold, fontSize: 9, letterSpacing: 1, color: colors.positive, marginTop: 2 }}>KHỚP QUỸ</T>
        </View>
      </Float>
      <Float x={36} y={318} rot={-1} phase={3}>
        <Pill text="chia đều · tính tới từng đồng" color={colors.accent} bg={colors.accentSoft} />
      </Float>
    </>
  );
}

function Doc({ icon, col, label, bg, fg, children }: { icon: 'image' | 'pdf' | 'sheet' | 'text'; col: string; label: string; bg: string; fg: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: 116, height: 150, borderRadius: 18, backgroundColor: bg, borderWidth: 1, borderColor: colors.line2, padding: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={icon} size={16} color={col} strokeWidth={2} />
        <T style={{ fontFamily: font.bold, fontSize: 11, color: fg }}>{label}</T>
      </View>
      <View style={{ marginTop: 10 }}>{children}</View>
    </View>
  );
}

function Lines({ color, n, widths = [100, 80, 90, 60] }: { color: string; n: number; widths?: number[] }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ height: 5, borderRadius: 3, backgroundColor: color, width: `${widths[i % widths.length]}%`, marginTop: 7 }} />
      ))}
    </>
  );
}

export function Ill4() {
  const { colors } = useTheme();
  return (
    <>
      <Glow />
      <Float x={8} y={112} rot={-13} phase={1}>
        <Doc icon="image" col="#9CC4F2" label="Ảnh" bg={colors.surface} fg={colors.text}>
          <T v="num" size={13}>
            1.769.667
          </T>
          <Lines color={colors.line2} n={4} />
        </Doc>
      </Float>
      <Float x={228} y={112} rot={13} phase={3}>
        <Doc icon="text" col="#B8A9F0" label="Chữ" bg={colors.surface} fg={colors.text}>
          <View style={{ backgroundColor: '#22304A', borderRadius: 10, borderBottomLeftRadius: 3, padding: 8 }}>
            <Lines color="rgba(255,255,255,0.3)" n={3} />
          </View>
        </Doc>
      </Float>
      <Float x={80} y={72} rot={-5} phase={2}>
        <Doc icon="sheet" col="#1F7A4D" label="Excel" bg="#FFFFFF" fg="#1A1C22">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
            {Array.from({ length: 18 }, (_, i) => (
              <View key={i} style={{ width: '31%', height: 12, backgroundColor: i < 3 ? '#1F7A4D' : i % 3 === 2 ? '#DDEFE4' : '#F4F7F5' }} />
            ))}
          </View>
        </Doc>
      </Float>
      <Float x={156} y={54} rot={5}>
        <Doc icon="pdf" col="#C4492B" label="PDF" bg="#FBF8F1" fg="#1A1C22">
          <T v="num" size={14} color="#1A1C22">
            Chuyến đi
          </T>
          <Lines color="#1A1C2222" n={6} />
        </Doc>
      </Float>
      <Float x={118} y={286} phase={4}>
        <LinearGradient colors={colors.accentGrad} style={{ height: 44, width: 114, borderRadius: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Icon name="share" size={18} color={colors.accentInk} strokeWidth={2.2} />
          <T style={{ fontFamily: font.bold, fontSize: 13, color: colors.accentInk }}>Chia sẻ</T>
        </LinearGradient>
      </Float>
    </>
  );
}


/** Trang "Lên kế hoạch": lịch trình một ngày + kho địa điểm + nhãn chi phí dự kiến. */
export function Ill5() {
  const { colors } = useTheme();
  const rows = [
    { t: '07:00', title: 'Ăn sáng bánh mì', place: 'Bánh mì 555', done: true },
    { t: '08:00', title: 'Tour Kỳ Co – Eo Gió', place: 'Nhơn Lý', est: '400.000 ₫/người' },
    { t: '16:30', title: 'Cafe ngắm biển', place: 'The sound' },
  ];
  return (
    <>
      <Glow />
      <Float x={30} y={22} phase={1}>
        <Pill text="Ngày 1 · CN 05/07" color={colors.accent} bg={colors.accentSoft} />
      </Float>
      <Float x={40} y={66} rot={-2}>
        <View style={{ width: 270, paddingHorizontal: 14, paddingVertical: 4, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line2 }}>
          {rows.map((r, k) => (
            <View key={r.t} style={{ flexDirection: 'row', gap: 10, paddingVertical: 10, borderTopWidth: k ? 1 : 0, borderTopColor: colors.line }}>
              <T v="mono" style={{ width: 40, paddingTop: 2 }} color={colors.text}>
                {r.t}
              </T>
              <View style={{ flex: 1, gap: 3 }}>
                <T v="label" style={{ fontSize: 13, textDecorationLine: r.done ? 'line-through' : 'none' }} color={r.done ? colors.mist : colors.text}>
                  {r.title}
                </T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Icon name="pin" size={11} color={colors.mist} />
                  <T v="small" style={{ fontSize: 10.5 }}>
                    {r.place}
                  </T>
                </View>
                {r.est ? (
                  <View style={{ alignSelf: 'flex-start', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line2, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 }}>
                    <T style={{ fontFamily: font.medium, fontSize: 9.5, color: colors.mist }}>Dự kiến {r.est}</T>
                  </View>
                ) : null}
              </View>
              <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: r.done ? colors.positive : colors.line2, backgroundColor: r.done ? colors.positiveSoft : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
                {r.done ? <Icon name="check" size={11} color={colors.positive} strokeWidth={2.8} /> : null}
              </View>
            </View>
          ))}
        </View>
      </Float>
      <Float x={22} y={292} rot={-4} phase={2}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, paddingRight: 12, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line2 }}>
          <View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="map" size={16} color={colors.accent} />
          </View>
          <View>
            <T v="label" style={{ fontSize: 12 }}>
              Đồi cát Phương Mai
            </T>
            <T style={{ fontFamily: font.semibold, fontSize: 9.5, color: colors.mist }}>Muốn đi</T>
          </View>
        </View>
      </Float>
      <Float x={224} y={300} rot={6} phase={3}>
        <LinearGradient colors={colors.accentGrad} style={{ height: 40, paddingHorizontal: 14, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="share" size={16} color={colors.accentInk} strokeWidth={2.2} />
          <T style={{ fontFamily: font.bold, fontSize: 12, color: colors.accentInk }}>Gửi nhóm</T>
        </LinearGradient>
      </Float>
    </>
  );
}
