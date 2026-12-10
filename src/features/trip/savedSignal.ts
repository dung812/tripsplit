const listeners = new Set<(tripId: number) => void>();

export function announceExpenseSaved(tripId: number) {
  listeners.forEach((listener) => listener(tripId));
}

export function onExpenseSaved(listener: (tripId: number) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
