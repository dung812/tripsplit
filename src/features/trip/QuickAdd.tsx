import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TextInput, View } from 'react-native';

import { useLiveQuery } from '../../db/live';
import { createExpenses, deleteExpense, listTemplates } from '../../db/repo';
import type { ExpenseTemplate, Member } from '../../db/types';
import { formatVND } from '../../domain/money';
import { parseQuickLine, sameTitle } from '../../domain/quickAdd';
import { font, radius, useTheme } from '../../theme/theme';
import { Pressy } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Icon } from '../../ui/Icon';
import { T } from '../../ui/Text';
import { announceExpenseSaved } from './savedSignal';

interface Draft {
  title: string;
  amount: number;
  paidBy: number | null;
  sharerIds: number[];
}

/** Dựng khoản chi từ mẫu, bỏ người đã không còn trong chuyến. */
function fromTemplate(t: ExpenseTemplate, members: Member[]): Draft {
  const ids = new Set(members.map((m) => m.id));
  const picked = t.shareAll ? members.map((m) => m.id) : t.sharerIds.filter((id) => ids.has(id));
  return {
    title: t.title,
    amount: t.amount,
    paidBy: t.paidBy !== null && ids.has(t.paidBy) ? t.paidBy : null,
    sharerIds: picked.length > 0 ? picked : members.map((m) => m.id),
  };
}

/**
 * Ô nhập nhanh một dòng ("cà phê 45"): chia đều cho mọi người (kể cả người cầm quỹ), trả từ quỹ, giờ hiện tại.
 * Gõ đúng tên một mẫu (không kèm số) thì dùng số tiền / người chia của mẫu.
 * Sau khi thêm có thanh Hoàn tác / Sửa trong vài giây.
 */
export function QuickAdd({ tripId, members, autoFocus }: { tripId: number; members: Member[]; autoFocus?: boolean }) {
  const { colors } = useTheme();
  const templates = useLiveQuery(() => listTemplates(tripId), [tripId]);
  const [text, setText] = useState('');
  const [last, setLast] = useState<{ id: number; label: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const draft = useMemo<Draft | null>(() => {
    const t = text.trim();
    if (!t) return null;
    const parsed = parseQuickLine(t);
    if (parsed) {
      return { title: parsed.title, amount: parsed.amount, paidBy: null, sharerIds: members.map((m) => m.id) };
    }
    const tpl = templates.find((x) => sameTitle(x.title, t));
    return tpl ? fromTemplate(tpl, members) : null;
  }, [text, templates, members]);

  const submit = () => {
    if (!draft || draft.sharerIds.length === 0) return;
    const [id] = createExpenses([{ tripId, title: draft.title, amount: draft.amount, paidBy: draft.paidBy, at: Date.now(), sharerIds: draft.sharerIds }]);
    haptic.success();
    announceExpenseSaved(tripId);
    setLast({ id, label: `${formatVND(draft.amount)}${draft.title ? ` · ${draft.title}` : ''}` });
    setText('');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setLast(null), 6000);
    inputRef.current?.focus();
  };

  const undo = () => {
    if (!last) return;
    deleteExpense(last.id);
    haptic.light();
    setLast(null);
  };
  const edit = () => {
    if (!last) return;
    const id = last.id;
    setLast(null);
    router.push({ pathname: '/trip/[id]/expense', params: { id: String(tripId), expenseId: String(id) } });
  };

  const n = draft?.sharerIds.length ?? 0;
  const payer = draft?.paidBy != null ? `${members.find((m) => m.id === draft.paidBy)?.name ?? '?'} ứng` : 'từ quỹ';
  const hasText = text.trim().length > 0;

  return (
    <View style={{ marginBottom: 16 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          height: 52,
          paddingLeft: 14,
          paddingRight: 8,
          borderRadius: radius.lg,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.line2,
        }}
      >
        <Icon name="sparkle" size={18} color={colors.accent} />
        <TextInput
          ref={inputRef}
          autoFocus={autoFocus}
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          blurOnSubmit={false}
          returnKeyType="send"
          placeholder="Nhập nhanh: cà phê 45"
          placeholderTextColor={colors.dim}
          style={{ flex: 1, color: colors.text, fontFamily: font.semibold, fontSize: 15.5, paddingVertical: 0 }}
        />
        <Pressy
          onPress={submit}
          disabled={!draft}
          accessibilityRole="button"
          accessibilityLabel="Thêm khoản chi"
          style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="check" size={18} color={colors.accentInk} strokeWidth={2.6} />
        </Pressy>
      </View>

      {draft ? (
        <T v="small" style={{ marginTop: 8, paddingHorizontal: 4 }}>
          {formatVND(draft.amount)} · {draft.title || 'Khoản chi'} · chia đều {n} người · {payer}
        </T>
      ) : hasText ? (
        <T v="small" style={{ marginTop: 8, paddingHorizontal: 4 }} color={colors.dim}>
          Thêm số tiền, ví dụ “{text.trim()} 45” (45 = 45.000 ₫).
        </T>
      ) : last ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, paddingHorizontal: 4 }}>
          <Icon name="check" size={16} color={colors.positive} strokeWidth={2.6} />
          <T v="small" color={colors.positive} style={{ flex: 1 }} numberOfLines={1}>
            Đã thêm {last.label}
          </T>
          <Pressy onPress={undo} hitSlop={10} accessibilityRole="button" accessibilityLabel="Hoàn tác khoản vừa thêm">
            <T style={{ fontFamily: font.bold, fontSize: 12.5, color: colors.accent }}>Hoàn tác</T>
          </Pressy>
          <Pressy onPress={edit} hitSlop={10} accessibilityRole="button" accessibilityLabel="Sửa khoản vừa thêm">
            <T style={{ fontFamily: font.bold, fontSize: 12.5, color: colors.accent }}>Sửa</T>
          </Pressy>
        </View>
      ) : (
        <T v="small" style={{ marginTop: 8, paddingHorizontal: 4 }} color={colors.dim}>
          Chia đều cho cả {members.length} người, trả từ quỹ. 45 = 45.000 ₫ · 1tr2 = 1.200.000 ₫
        </T>
      )}
    </View>
  );
}
