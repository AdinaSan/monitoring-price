/** Список id с элементом `from`, перенесённым на место `to`; за границами списка — без изменений. */
export function moveId(ids: readonly string[], from: number, to: number): string[] {
  const next = [...ids];
  const moved = next[from];
  if (moved === undefined || to < 0 || to >= next.length || from === to) return next;
  next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}
