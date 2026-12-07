/** Виды системных состояний (заглушки; полные экраны — WA-1.02, WA-3.04, WA-4.05, WA-4.06). */
export const SYSTEM_STATES = ["outside-telegram", "revoked", "not-found"] as const;
export type SystemStateKind = (typeof SYSTEM_STATES)[number];

export function isSystemStateKind(value: string | undefined): value is SystemStateKind {
  return SYSTEM_STATES.some((kind) => kind === value);
}
