import React, { useRef, useState } from 'react';
import { View } from 'react-native';

import type { Member } from '../../db/types';
import { formatVND, groupDigits } from '../../domain/money';
import { RESULT_CAPTION, resultKind, type Report } from '../../domain/report';
import type { MemberResult, TripSummary } from '../../domain/settlement';
import { font, memberHue, useTheme } from '../../theme/theme';
import { Avatar } from '../../ui/Avatar';
import { Button, Card, Pressy, Section } from '../../ui/controls';
import { Money } from '../../ui/Money';
import { Appear, Bar, useCountUp } from '../../ui/motion';
import { Sheet } from '../../ui/Sheet';
import { T } from '../../ui/Text';
import { ReminderSheet } from './ReminderSheet';

function Tag({ text, color, bg }: { text: string; color: string; bg: string }) {
  return (
    <View style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-end' }}>
      <T style={{ fontFamily: font.bold, fontSize: 10.5, color }}>{text}</T>
    </View>
  );
}

function PersonCard({ r, index, delay, onPress }: { r: MemberResult; index: number; delay: number; onPress: () => void }) {
  const { colors } = useTheme();
  const kind = resultKind(r);
  const good = kind === 'refund' || kind === 'holder-keep';
  const col = kind === 'even' ? colors.mist : good ? colors.positive : colors.negative;
  const soft = kind === 'even' ? colors.surface2 : good ? colors.positiveSoft : colors.negativeSoft;
  const amount = useCountUp(r.amount, { delay });
  const cap = RESULT_CAPTION[kind];
  const used = r.contributed > 0 ? r.share / r.contributed : 0;
  const hue = memberHue(colors, index, r.isTreasurer);

  return (
    <Pressy onPress={onPress} scaleTo={0.98} style={{ marginBottom: 10 }} accessibilityRole="button" accessibilityLabel={`Chi tiết ${r.name}`}>
      <Card style={[{ padding: 16 }, r.isTreasurer && kind === 'holder-topup' ? { borderColor: `${colors.negative}44` } : null]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name={r.name} index={index} isTreasurer={r.isTreasurer} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T v="label" style={{ fontSize: 15.5 }} numberOfLines={1}>
                {r.name}
              </T>
              {r.isTreasurer ? (
                <View style={{ backgroundColor: colors.accentSoft, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 }}>
                  <T style={{ fontFamily: font.bold, fontSize: 10, color: colors.accent }}>Cầm quỹ</T>
                </View>
              ) : null}
            </View>
            <T v="small" style={{ marginTop: 2 }}>
              {r.isTreasurer ? `Phần chi ${formatVND(r.share)}` : `Đã đóng ${groupDigits(r.contributed)}`}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Tag text={cap.charAt(0).toUpperCase() + cap.slice(1)} color={col} bg={soft} />
            <Money value={r.amount} text={amount.text} size={21} color={col} symbol={false} />
          </View>
        </View>
        {!r.isTreasurer ? (
          <>
            <Bar value={used} color={hue} track={colors.line2} height={6} delay={delay} style={{ marginTop: 14 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
              <T v="small" style={{ fontSize: 11.5 }}>
                Phần chi <T style={{ fontFamily: font.semibold, fontSize: 11.5, color: colors.text }}>{groupDigits(r.share)}</T>
              </T>
              <T v="small" style={{ fontSize: 11.5 }}>
                {r.contributed > 0 ? `đã dùng ${Math.round(used * 100)}% cọc` : 'chưa đóng cọc'}
              </T>
            </View>
          </>
        ) : null}
      </Card>
    </Pressy>
  );
}

function Line({ label, value, strong, color, muted }: { label: string; value: string; strong?: boolean; color?: string; muted?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 7 }}>
      <T v={strong ? 'label' : 'body'} color={muted ? colors.mist : colors.text} style={{ flex: 1, fontSize: strong ? 14.5 : 14 }}>
        {label}
      </T>
      <T v="num" size={strong ? 17 : 15} color={color ?? (muted ? colors.mist : colors.text)}>
        {value}
      </T>
    </View>
  );
}

export function SummaryTab({ summary, members, report }: { summary: TripSummary; members: Member[]; report: Report }) {
  const { colors } = useTheme();
  const [person, setPerson] = useState<number | null>(null);
  const [remind, setRemind] = useState<number | null>(null);
  const afterDetail = useRef<(() => void) | null>(null);
  const indexOf = (id: number) => members.findIndex((m) => m.id === id);
  const friends = summary.members.filter((m) => !m.isTreasurer);
  const holder = summary.members.find((m) => m.isTreasurer);
  const ordered = holder ? [...friends, holder] : friends;
  const detail = report.people.find((p) => p.memberId === person);
  const holderNeg = summary.holderNet < 0;
  const detailRow = ordered.find((r) => r.memberId === person);
  const detailKind = detailRow && !detailRow.isTreasurer ? resultKind(detailRow) : null;
  const canRemind = detailKind === 'collect' || detailKind === 'refund';

  return (
    <View>
      <Section title="Từng người" right={<T v="small">chạm để xem chi tiết</T>} />
      {ordered.map((r, i) => (
        <Appear key={r.memberId} index={i}>
          <PersonCard r={r} index={indexOf(r.memberId)} delay={i * 60} onPress={() => setPerson(r.memberId)} />
        </Appear>
      ))}

      <Appear index={ordered.length}>
        <Section title="Đối chiếu quỹ" style={{ marginTop: 16 }} />
        <Card style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
          <Line label="Tổng cọc đã thu" value={groupDigits(summary.totalDeposits)} />
          <Line label="Chi từ quỹ" value={`- ${groupDigits(summary.fundPaid)}`} />
          <Line label="Tiền mặt còn trong quỹ" value={formatVND(summary.fundCash)} strong />
          {summary.advancedTotal > 0 ? <Line label="Bạn bè ứng trước (ngoài quỹ)" value={groupDigits(summary.advancedTotal)} muted /> : null}
          <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 4 }} />
          <Line label="Hoàn lại cho bạn bè" value={`- ${groupDigits(summary.totalRefund)}`} color={colors.positive} />
          {summary.totalCollect > 0 ? <Line label="Thu thêm từ bạn bè" value={`+ ${groupDigits(summary.totalCollect)}`} color={colors.negative} /> : null}
          <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 4 }} />
          <Line
            label={holderNeg ? 'Bạn bù thêm (phần chi của bạn)' : 'Tiền bạn còn giữ lại'}
            value={formatVND(Math.abs(summary.holderNet))}
            strong
            color={holderNeg ? colors.negative : colors.text}
          />
        </Card>
        <T v="small" style={{ marginTop: 10, paddingHorizontal: 4 }}>
          Mỗi khoản chi chia đều cho những người tham gia, tính tới từng đồng.
        </T>
      </Appear>

      <Sheet
        visible={!!detail}
        onClose={() => setPerson(null)}
        title={detail ? `Chi tiết · ${detail.name}` : ''}
        subtitle={detail ? `${detail.lines.length} khoản cùng chia` : undefined}
        scroll
        onClosed={() => {
          const next = afterDetail.current;
          afterDetail.current = null;
          next?.();
        }}
        footer={
          canRemind && detailRow ? (
            <Button
              title={detailKind === 'collect' ? 'Nhắc đóng thêm' : 'Báo hoàn tiền'}
              icon="share"
              variant="ghost"
              onPress={() => {
                const id = detailRow.memberId;
                afterDetail.current = () => setRemind(id);
                setPerson(null);
              }}
            />
          ) : undefined
        }
      >
        {detail ? (
          <View>
            {detail.lines.length === 0 ? <T v="body" color={colors.mist}>Chưa tham gia khoản chi nào.</T> : null}
            {detail.lines.map((l, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line, gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <T v="label" numberOfLines={1}>
                    {l.title}
                  </T>
                  <T v="small" style={{ marginTop: 2 }}>
                    {l.date} · {groupDigits(l.amount)} ÷ {l.sharerCount}
                  </T>
                </View>
                <T v="num" size={16}>
                  {groupDigits(l.part)}
                </T>
              </View>
            ))}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, padding: 14, borderRadius: 16, backgroundColor: colors.surface }}>
              <T v="small" style={{ flex: 1 }}>
                Cộng
                {detail.isTreasurer && detail.share !== detail.exactTotal ? ' (gồm phần lẻ đồng khi chia)' : ''}
              </T>
              <Money value={detail.share} size={19} />
            </View>
          </View>
        ) : null}
      </Sheet>

      <ReminderSheet visible={remind !== null} onClose={() => setRemind(null)} report={report} memberId={remind} index={remind === null ? 0 : indexOf(remind)} />
    </View>
  );
}
