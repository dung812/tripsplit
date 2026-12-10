import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { setPlaceVisited, setPlanDays, setPlanItemDone } from '../../db/repo';
import type { Place, PlaceKind, PlanItem } from '../../db/types';
import { addDaysKey, keyToNoonMs, todayKey, weekdayOf, formatKey } from '../../domain/dates';
import {
  estimateLabel,
  PLACE_KIND_INFO,
  PLACE_KIND_ORDER,
  PLACE_STATUS_LABEL,
  placeStatus,
  planDayCount,
  sortPlanItems,
  timeLabel,
  type PlaceStatus,
} from '../../domain/plan';
import { font, radius, useTheme } from '../../theme/theme';
import { Card, Chip, Pressy } from '../../ui/controls';
import { haptic } from '../../ui/haptics';
import { Icon, type IconName } from '../../ui/Icon';
import { Appear } from '../../ui/motion';
import { T } from '../../ui/Text';
import { EstimateTag } from './fields';
import type { PlanItemPreset } from './PlanItemSheet';

export type PlanView = 'schedule' | 'places';

export const KIND_ICON: Record<PlaceKind, IconName> = { food: 'bowl', cafe: 'coffee', sight: 'map', other: 'pin' };

export function PlanTab({
  startDate,
  tripId,
  planDays,
  items,
  places,
  view,
  onViewChange,
  onEditItem,
  onEditPlace,
  onPaste,
  onShare,
}: {
  startDate: string;
  tripId: number;
  planDays: number;
  items: PlanItem[];
  places: Place[];
  view: PlanView;
  onViewChange: (v: PlanView) => void;
  onEditItem: (item: PlanItem | null, preset?: PlanItemPreset) => void;
  onEditPlace: (place: Place | null) => void;
  onPaste: () => void;
  onShare: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
        <Chip label={`Lịch trình${items.length ? ` · ${items.length}` : ''}`} icon="cal" selected={view === 'schedule'} onPress={() => onViewChange('schedule')} />
        <Chip label={`Địa điểm${places.length ? ` · ${places.length}` : ''}`} icon="pin" selected={view === 'places'} onPress={() => onViewChange('places')} />
        <View style={{ flex: 1 }} />
        <Pressy onPress={onShare} hitSlop={8} accessibilityRole="button" accessibilityLabel="Chia sẻ kế hoạch" style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 8, paddingHorizontal: 4 }}>
          <Icon name="share" size={17} color={colors.accent} strokeWidth={2} />
          <T style={{ fontFamily: font.semibold, fontSize: 13, color: colors.accent }}>Chia sẻ</T>
        </Pressy>
      </View>
      {view === 'schedule' ? (
        <Schedule tripId={tripId} startDate={startDate} planDays={planDays} items={items} places={places} onEditItem={onEditItem} />
      ) : (
        <Places places={places} items={items} onEditPlace={onEditPlace} onPaste={onPaste} />
      )}
    </View>
  );
}

/* ------------------------------- Lịch trình ------------------------------- */

function Schedule({
  tripId,
  startDate,
  planDays,
  items,
  places,
  onEditItem,
}: {
  tripId: number;
  startDate: string;
  planDays: number;
  items: PlanItem[];
  places: Place[];
  onEditItem: (item: PlanItem | null, preset?: PlanItemPreset) => void;
}) {
  const { colors } = useTheme();
  const count = planDayCount(planDays, items);
  const sorted = useMemo(() => sortPlanItems(items), [items]);
  const placeById = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const today = todayKey();
  const lastEmpty = count > 1 && !items.some((i) => i.day === count);

  return (
    <View>
      {items.length === 0 ? (
        <T v="small" style={{ marginBottom: 14 }}>
          Ghi lịch trình theo từng ngày: giờ (hoặc buổi), hoạt động, địa điểm, ghi chú. Lịch trình tách riêng với phần tiền — đổi kế hoạch thoải mái, không ảnh hưởng chia tiền.
        </T>
      ) : null}
      {Array.from({ length: count }, (_, i) => i + 1).map((day, idx) => {
        const key = addDaysKey(startDate, day - 1);
        const dayItems = sorted.filter((i) => i.day === day);
        const isToday = key === today;
        return (
          <Appear key={day} index={idx} style={{ marginBottom: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, paddingHorizontal: 2, gap: 8 }}>
              <T v="cap" style={{ flexShrink: 1 }} color={isToday ? colors.accent : colors.mist}>
                Ngày {day} · {weekdayOf(keyToNoonMs(key))} {formatKey(key).slice(0, 5)}
              </T>
              {isToday ? (
                <View style={{ backgroundColor: colors.accentSoft, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 }}>
                  <T style={{ fontFamily: font.semibold, fontSize: 10.5, color: colors.accent }}>Hôm nay</T>
                </View>
              ) : null}
              <View style={{ flex: 1 }} />
              <Pressable onPress={() => onEditItem(null, { day })} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Thêm hoạt động ngày ${day}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="plus" size={15} color={colors.accent} strokeWidth={2.4} />
                <T style={{ fontFamily: font.semibold, fontSize: 12.5, color: colors.accent }}>Thêm</T>
              </Pressable>
            </View>
            {dayItems.length === 0 ? (
              <Pressy
                onPress={() => onEditItem(null, { day })}
                scaleTo={0.98}
                accessibilityRole="button"
                style={{ borderRadius: radius.xl, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line2, paddingVertical: 18, alignItems: 'center' }}
              >
                <T v="small">Chưa có hoạt động · chạm để thêm</T>
              </Pressy>
            ) : (
              <Card style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
                {dayItems.map((it, i) => {
                  const place = it.placeId !== null ? placeById.get(it.placeId) : undefined;
                  const est = estimateLabel(it.estAmount, it.estPerPerson);
                  const time = timeLabel(it);
                  return (
                    <View key={it.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                      <Pressy
                        scaleTo={0.98}
                        onPress={() => onEditItem(it)}
                        accessibilityRole="button"
                        accessibilityLabel={`Sửa ${it.title}`}
                        style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12 }}
                      >
                        <View style={{ width: 52, paddingTop: 2 }}>
                          <T v="mono" color={time ? colors.text : colors.dim} numberOfLines={1}>
                            {it.startMin !== null ? time.split(' – ')[0] : time || '—'}
                          </T>
                          {it.startMin !== null && time.includes(' – ') ? (
                            <T v="mono" style={{ fontSize: 10.5, marginTop: 2 }}>
                              {time.split(' – ')[1]}
                            </T>
                          ) : null}
                        </View>
                        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                          <T v="label" style={{ fontSize: 15, textDecorationLine: it.done ? 'line-through' : 'none' }} color={it.done ? colors.mist : colors.text}>
                            {it.title}
                          </T>
                          {place ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                              <Icon name="pin" size={13} color={colors.mist} />
                              <T v="small" numberOfLines={1} style={{ flexShrink: 1 }}>
                                {place.name}
                              </T>
                            </View>
                          ) : null}
                          {it.note ? <T v="small" numberOfLines={3}>{it.note}</T> : null}
                          {est ? <EstimateTag text={est} /> : null}
                        </View>
                      </Pressy>
                      <DoneCheck
                        on={it.done}
                        label={it.done ? `Bỏ đánh dấu xong ${it.title}` : `Đánh dấu xong ${it.title}`}
                        onPress={() => setPlanItemDone(it.id, !it.done)}
                      />
                    </View>
                  );
                })}
              </Card>
            )}
          </Appear>
        );
      })}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip label="Thêm ngày" icon="plus" onPress={() => setPlanDays(tripId, count + 1)} />
        {lastEmpty ? <Chip label={`Bớt ngày ${count}`} icon="close" onPress={() => setPlanDays(tripId, count - 1)} /> : null}
      </View>
    </View>
  );
}

function DoneCheck({ on, onPress, label, alignTop = true }: { on: boolean; onPress: () => void; label: string; alignTop?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={{ paddingTop: alignTop ? 14 : 0, paddingLeft: 2 }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          borderWidth: 1.5,
          borderColor: on ? colors.positive : colors.line2,
          backgroundColor: on ? colors.positiveSoft : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {on ? <Icon name="check" size={14} color={colors.positive} strokeWidth={2.8} /> : null}
      </View>
    </Pressable>
  );
}

/* -------------------------------- Địa điểm -------------------------------- */

function Places({ places, items, onEditPlace, onPaste }: { places: Place[]; items: PlanItem[]; onEditPlace: (p: Place | null) => void; onPaste: () => void }) {
  const { colors } = useTheme();
  const [filter, setFilter] = useState<PlaceKind | 'all'>('all');
  const kinds = PLACE_KIND_ORDER.filter((k) => places.some((p) => p.kind === k));
  const active = filter !== 'all' && !kinds.includes(filter) ? 'all' : filter;
  const groups = (active === 'all' ? kinds : [active]).map((k) => ({ kind: k, list: places.filter((p) => p.kind === k) }));

  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
        <Chip label="Dán danh sách" icon="paste" onPress={onPaste} />
      </View>
      {places.length === 0 ? (
        <Appear style={{ alignItems: 'center', paddingVertical: 30, paddingHorizontal: 24 }}>
          <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="pin" size={28} color={colors.accent} />
          </View>
          <T v="h2" align="center" style={{ marginTop: 16 }}>
            Kho địa điểm trống
          </T>
          <T v="body" color={colors.mist} align="center" style={{ marginTop: 6 }}>
            Gom quán ăn, cafe, điểm tham quan muốn đi.{'\n'}Bấm “Địa điểm” hoặc dán cả danh sách.
          </T>
        </Appear>
      ) : (
        <>
          {kinds.length > 1 ? (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              <Chip label="Tất cả" selected={active === 'all'} onPress={() => setFilter('all')} />
              {kinds.map((k) => (
                <Chip key={k} label={PLACE_KIND_INFO[k].label} selected={active === k} onPress={() => setFilter(k)} />
              ))}
            </View>
          ) : null}
          {groups.map((g, gi) => (
            <Appear key={g.kind} index={gi} style={{ marginBottom: 18 }}>
              <T v="cap" style={{ marginBottom: 10, paddingHorizontal: 2 }}>
                {PLACE_KIND_INFO[g.kind].label} · {g.list.length}
              </T>
              <Card style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
                {g.list.map((p, i) => {
                  const st = placeStatus(p, items);
                  return (
                    <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                      <Pressy
                        scaleTo={0.98}
                        onPress={() => onEditPlace(p)}
                        accessibilityRole="button"
                        accessibilityLabel={p.name}
                        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}
                      >
                        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
                          <Icon name={KIND_ICON[p.kind]} size={20} color={st === 'visited' ? colors.positive : colors.mist} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <T v="label" style={{ fontSize: 15 }} numberOfLines={1}>
                            {p.name}
                          </T>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                            <StatusPill status={st} />
                            {p.address ? (
                              <T v="small" numberOfLines={1} style={{ flexShrink: 1 }}>
                                {p.address}
                              </T>
                            ) : null}
                            {p.link ? <Icon name="link" size={13} color={colors.mist} /> : null}
                          </View>
                        </View>
                      </Pressy>
                      <DoneCheck
                        on={p.visited}
                        label={p.visited ? `Bỏ đánh dấu đã ghé ${p.name}` : `Đánh dấu đã ghé ${p.name}`}
                        onPress={() => setPlaceVisited(p.id, !p.visited)}
                        alignTop={false}
                      />
                    </View>
                  );
                })}
              </Card>
            </Appear>
          ))}
        </>
      )}
    </View>
  );
}

function StatusPill({ status }: { status: PlaceStatus }) {
  const { colors } = useTheme();
  const col = status === 'visited' ? colors.positive : status === 'scheduled' ? colors.accent : colors.mist;
  const bg = status === 'visited' ? colors.positiveSoft : status === 'scheduled' ? colors.accentSoft : colors.surface2;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 }}>
      <T style={{ fontFamily: font.semibold, fontSize: 10.5, color: col }}>{PLACE_STATUS_LABEL[status]}</T>
    </View>
  );
}
