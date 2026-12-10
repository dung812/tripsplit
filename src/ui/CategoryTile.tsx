import React from 'react';
import { View } from 'react-native';

import { categoryOf, type Category } from '../domain/category';
import { useTheme } from '../theme/theme';
import { Icon, type IconName } from './Icon';

export const CATEGORY: Record<Category, { icon: IconName; dark: string; light: string; label: string }> = {
  food: { icon: 'bowl', dark: '#F5B58A', light: '#C2652B', label: 'Ăn uống' },
  drink: { icon: 'coffee', dark: '#8FD3E0', light: '#2D8C9E', label: 'Đồ uống' },
  ticket: { icon: 'ticket', dark: '#B8A9F0', light: '#7058C9', label: 'Vé, vui chơi' },
  car: { icon: 'car', dark: '#9CC4F2', light: '#3B76BF', label: 'Di chuyển' },
  stay: { icon: 'bed', dark: '#C8E08A', light: '#6F8E25', label: 'Chỗ ở' },
  shop: { icon: 'bag', dark: '#F2A7A0', light: '#C2554C', label: 'Mua sắm' },
  other: { icon: 'receipt', dark: '#8E97A8', light: '#6B6F7A', label: 'Khác' },
};

export function useCategoryColor(cat: Category) {
  const { isDark } = useTheme();
  return isDark ? CATEGORY[cat].dark : CATEGORY[cat].light;
}

/** Ô icon loại khoản chi, tự nhận theo tên. */
export function CategoryTile({ title, size = 44 }: { title: string; size?: number }) {
  const cat = categoryOf(title);
  const col = useCategoryColor(cat);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        backgroundColor: `${col}22`,
        borderWidth: 1,
        borderColor: `${col}33`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={CATEGORY[cat].icon} size={size * 0.5} color={col} />
    </View>
  );
}
