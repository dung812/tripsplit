import { LinearGradient } from 'expo-linear-gradient';
import React, { forwardRef } from 'react';
import { View } from 'react-native';

import { groupDigits } from '../../domain/money';
import type { Report } from '../../domain/report';
import { font, useTheme } from '../../theme/theme';
import { Avatar } from '../../ui/Avatar';
import { BrandFooter } from '../BrandFooter';
import { Logo } from '../../ui/Logo';
import { T } from '../../ui/Text';

/** Ảnh bảng tổng kết để gửi nhóm chat (chụp bằng react-native-view-shot). */
export const ShareCard = forwardRef<View, { report: Report; indexOf: (id: number) => number }>(function ShareCard({ report, indexOf }, ref) {
  const { colors } = useTheme();
  const s = report.summary;
  const friends = report.rows.filter((r) => !r.isTreasurer);
  const holder = report.rows.find((r) => r.isTreasurer);
  const rows = holder ? [...friends, holder] : friends;
  const W = 400;
  const colW = [0, 92, 84, 100];

  return (
    <View ref={ref} collapsable={false} style={{ width: W, backgroundColor: colors.bg, padding: 14 }}>
      <LinearGradient colors={colors.heroGrad} style={{ borderRadius: 26, borderWidth: 1, borderColor: colors.line2, padding: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Logo size={18} />
          <T style={{ fontFamily: font.semibold, fontSize: 12.5, color: colors.mist, flex: 1 }}>Chia tiền nhóm</T>
          <View style={{ backgroundColor: colors.accentSoft, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
            <T style={{ fontFamily: font.bold, fontSize: 10.5, color: colors.accent }}>Tổng kết</T>
          </View>
        </View>
        <T v="display" style={{ marginTop: 14, fontSize: 30 }} numberOfLines={2}>
          {report.tripName}
        </T>
        <T v="small" style={{ marginTop: 2 }}>
          {report.startLabel} · {report.memberCount} người
        </T>
        <View style={{ flexDirection: 'row', marginTop: 16, gap: 10 }}>
          {[
            ['Tổng chi', s.totalExpense],
            ['Cọc đã thu', s.totalDeposits],
            ['Quỹ còn', s.fundCash],
          ].map(([k, v]) => (
            <View key={k as string} style={{ flex: 1 }}>
              <T v="cap" style={{ fontSize: 9 }}>
                {k as string}
              </T>
              <T v="num" size={17} style={{ marginTop: 3 }}>
                {(v as number) < 0 ? '-' : ''}
                {groupDigits(v as number)}
              </T>
            </View>
          ))}
        </View>

        <View style={{ marginTop: 16, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: colors.line }}>
          <View style={{ flexDirection: 'row', backgroundColor: colors.surface2, paddingHorizontal: 12, paddingVertical: 9 }}>
            <T v="cap" style={{ flex: 1, fontSize: 9 }}>
              Thành viên
            </T>
            <T v="cap" style={{ width: colW[1], fontSize: 9, textAlign: 'right' }}>
              Đã đóng
            </T>
            <T v="cap" style={{ width: colW[2], fontSize: 9, textAlign: 'right' }}>
              Phần chi
            </T>
            <T v="cap" style={{ width: colW[3], fontSize: 9, textAlign: 'right' }}>
              Kết quả
            </T>
          </View>
          {rows.map((r, i) => {
            const good = r.kind === 'refund' || r.kind === 'holder-keep';
            const col = r.kind === 'even' ? colors.mist : good ? colors.positive : colors.negative;
            return (
              <View
                key={r.memberId}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 12,
                  paddingVertical: 11,
                  borderTopWidth: 1,
                  borderTopColor: colors.line,
                  backgroundColor: r.isTreasurer ? colors.surface : 'transparent',
                }}
              >
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <Avatar name={r.name} index={indexOf(r.memberId)} isTreasurer={r.isTreasurer} size={24} />
                  <T v="label" numberOfLines={1} style={{ flexShrink: 1, fontSize: 13.5 }}>
                    {r.name}
                  </T>
                </View>
                <T v="num" size={r.contributed >= 100_000_000 ? 11 : 13.5} style={{ width: colW[1], textAlign: 'right' }} color={colors.mist}>
                  {r.isTreasurer && r.contributed === 0 ? '—' : groupDigits(r.contributed)}
                </T>
                <T v="num" size={r.share >= 100_000_000 ? 11 : 13.5} style={{ width: colW[2], textAlign: 'right' }} color={colors.mist}>
                  {groupDigits(r.share)}
                </T>
                <View style={{ width: colW[3], alignItems: 'flex-end' }}>
                  <T v="num" size={r.amount >= 100_000_000 ? 11 : 15} color={col}>
                    {r.kind === 'even' ? '0' : groupDigits(r.amount)}
                  </T>
                  {report.rounding ? <T v="small" style={{ fontSize: 8 }} numberOfLines={1}>chính xác {groupDigits(r.exactAmount ?? 0)}</T> : null}
                  <T style={{ fontFamily: font.regular, fontSize: 9.5, color: col, opacity: 0.85 }}>{r.isTreasurer ? `${r.caption} (cầm quỹ)` : r.caption}</T>
                </View>
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
          <T v="small" style={{ fontSize: 10.5 }} color={colors.dim}>
            Chia đều theo người tham gia
          </T>
          <T v="small" style={{ fontSize: 10.5 }} color={colors.dim}>
            Đơn vị: đồng
          </T>
        </View>
        {report.rounding ? <T v="small" style={{ marginTop: 6, fontSize: 10 }}>Đã làm tròn tới {groupDigits(report.rounding.step)} ₫ · Chênh lệch người cầm quỹ {report.rounding.difference >= 0 ? '+' : '−'}{groupDigits(Math.abs(report.rounding.difference))} ₫</T> : null}
        <BrandFooter />
      </LinearGradient>
    </View>
  );
});
