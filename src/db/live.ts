import { useMemo, useSyncExternalStore } from 'react';

/**
 * Cơ chế "dữ liệu đổi thì vẽ lại" rất nhẹ: mỗi lần ghi DB gọi notifyChange(),
 * các màn hình đang dùng useLiveQuery sẽ chạy lại truy vấn.
 */
let version = 0;
const listeners = new Set<() => void>();

export function notifyChange() {
  version += 1;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return version;
}

export function useLiveQuery<T>(query: () => T, deps: ReadonlyArray<unknown> = []): T {
  const v = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(query, [v, ...deps]);
}
