import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { addMember, deleteDeposit, deleteMember, renameMember } from '../../db/repo';
import type { Deposit, Member } from '../../db/types';
import { formatDate, formatTime } from '../../domain/dates';
import { formatVND, groupDigits } from '../../domain/money';
import type { TripSummary } from '../../domain/settlement';
import { font, useTheme } from '../../theme/theme';
import { Avatar } from '../../ui/Avatar';
import { Button, Card, IconButton, Pressy, Section } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Icon } from '../../ui/Icon';
import { Appear } from '../../ui/motion';
import { Sheet, SheetAction } from '../../ui/Sheet';
import { T } from '../../ui/Text';
import { DepositSheet } from './DepositSheet';
import { ConfirmSheet, PromptSheet } from './PromptSheet';

export function MembersTab({
  tripId,
  defaultDeposit,
  members,
  deposits,
  summary,
}: {
  tripId: number;
  defaultDeposit: number;
  members: Member[];
  deposits: Deposit[];
  summary: TripSummary;
}) {
  const { colors } = useTheme();
  const [depositFor, setDepositFor] = useState<Member | null>(null);
  const [menuFor, setMenuFor] = useState<Member | null>(null);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<Member | null>(null);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [delDeposit, setDelDeposit] = useState<Deposit | null>(null);
  const afterMenu = useRef<(() => void) | null>(null);

  const resultOf = useMemo(() => new Map(summary.members.map((r) => [r.memberId, r])), [summary]);
  const nameOf = useMemo(() => new Map(members.map((m) => [m.id, m.name])), [members]);

  return (
    <View>
      {members.map((m, i) => {
        const r = resultOf.get(m.id);
        return (
          <Appear key={m.id} index={i}>
            <Card style={{ padding: 14, marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatar name={m.name} index={i} isTreasurer={m.isTreasurer} size={44} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <T v="label" style={{ fontSize: 15.5 }} numberOfLines={1}>
                      {m.name}
                    </T>
                    {m.isTreasurer ? (
                      <View style={{ backgroundColor: colors.accentSoft, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 }}>
                        <T style={{ fontFamily: font.bold, fontSize: 10, color: colors.accent }}>Cầm quỹ</T>
                      </View>
                    ) : null}
                  </View>
                  <T v="small" style={{ marginTop: 2 }}>
                    Đã cọc {groupDigits(r?.deposited ?? 0)}
                    {(r?.advanced ?? 0) > 0 ? ` · đã ứng ${groupDigits(r?.advanced ?? 0)}` : ''}
                  </T>
                </View>
                {!m.isTreasurer ? (
                  <Pressy
                    onPress={() => setDepositFor(m)}
                    hitSlop={5}
                    hapticOnPress
                    accessibilityRole="button"
                    accessibilityLabel={`Thu cọc ${m.name}`}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 34, paddingHorizontal: 12, borderRadius: 12, backgroundColor: colors.accentSoft }}
                  >
                    <Icon name="plus" size={15} color={colors.accent} strokeWidth={2.4} />
                    <T style={{ fontFamily: font.bold, fontSize: 12.5, color: colors.accent }}>Cọc</T>
                  </Pressy>
                ) : null}
                <IconButton name="more" label={`Tùy chọn cho ${m.name}`} onPress={() => setMenuFor(m)} size={34} color={colors.mist} />
              </View>
            </Card>
          </Appear>
        );
      })}

      <Button
        title="Thêm thành viên"
        icon="plus"
        variant="ghost"
        onPress={() => {
          setPromptError(null);
          setAdding(true);
        }}
      />

      <Section title="Lịch sử cọc" style={{ marginTop: 26 }} right={<T v="small">giữ để xóa</T>} />
      {deposits.length === 0 ? (
        <T v="body" color={colors.mist}>
          Chưa ghi nhận khoản cọc nào.
        </T>
      ) : (
        <Card style={{ paddingHorizontal: 14, paddingVertical: 2 }}>
          {deposits.map((d, i) => {
            const idx = members.findIndex((m) => m.id === d.memberId);
            const mem = members[idx];
            return (
              <Pressy
                key={d.id}
                scaleTo={0.98}
                onLongPress={() => {
                  haptic.warn();
                  setDelDeposit(d);
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}
              >
                {mem ? <Avatar name={mem.name} index={idx} isTreasurer={mem.isTreasurer} size={32} /> : null}
                <View style={{ flex: 1 }}>
                  <T v="label">{nameOf.get(d.memberId) ?? '?'}</T>
                  <T v="small" style={{ marginTop: 2 }}>
                    {formatDate(d.at)} {formatTime(d.at)}
                    {d.note ? ` · ${d.note}` : ''}
                  </T>
                </View>
                <T v="num" size={16}>
                  {groupDigits(d.amount)}
                </T>
              </Pressy>
            );
          })}
        </Card>
      )}

      <DepositSheet visible={!!depositFor} tripId={tripId} member={depositFor} defaultAmount={defaultDeposit} onClose={() => setDepositFor(null)} />

      <Sheet visible={!!menuFor} onClose={() => setMenuFor(null)} onClosed={() => { const next = afterMenu.current; afterMenu.current = null; next?.(); }} title={menuFor?.name}>
        <SheetAction
          label="Đổi tên"
          icon={<Icon name="edit" size={20} color={colors.text} />}
          onPress={() => {
            const m = menuFor;
            setMenuFor(null);
            setPromptError(null);
            afterMenu.current = () => setRenaming(m);
          }}
        />
        <SheetAction
          label="Xóa thành viên"
          danger
          icon={<Icon name="trash" size={20} color={colors.danger} />}
          onPress={() => {
            const m = menuFor;
            setMenuFor(null);
            afterMenu.current = () => {
              if (m && !deleteMember(m.id)) setNotice(m.isTreasurer ? 'Không thể xóa người cầm quỹ.' : `${m.name} đã có cọc hoặc khoản chi. Hãy xóa các khoản đó trước.`);
            };
          }}
        />
      </Sheet>

      <PromptSheet
        visible={adding}
        title="Thêm thành viên"
        placeholder="Tên"
        confirm="Thêm"
        error={promptError}
        onClose={() => setAdding(false)}
        onSubmit={(t) => {
          try {
            addMember(tripId, t);
            haptic.success();
            setAdding(false);
          } catch (e) {
            setPromptError(e instanceof Error ? e.message : 'Không thêm được');
          }
        }}
      />
      <PromptSheet
        visible={!!renaming}
        title="Đổi tên"
        initial={renaming?.name ?? ''}
        error={promptError}
        onClose={() => setRenaming(null)}
        onSubmit={(t) => {
          if (!renaming) return;
          try {
            renameMember(renaming.id, tripId, t);
            setRenaming(null);
          } catch (e) {
            setPromptError(e instanceof Error ? e.message : 'Không đổi được tên');
          }
        }}
      />
      <ConfirmSheet
        visible={!!delDeposit}
        title="Xóa khoản cọc này?"
        message={delDeposit ? `${nameOf.get(delDeposit.memberId) ?? ''} · ${formatVND(delDeposit.amount)}` : ''}
        confirm="Xóa"
        danger
        onClose={() => setDelDeposit(null)}
        onConfirm={() => {
          if (delDeposit) deleteDeposit(delDeposit.id);
          setDelDeposit(null);
        }}
      />
      <Sheet visible={!!notice} onClose={() => setNotice(null)} title="Không xóa được" footer={<Button title="Đã hiểu" variant="ghost" onPress={() => setNotice(null)} />}>
        <T v="body">{notice}</T>
      </Sheet>
    </View>
  );
}
