import { hapticFeedback } from "@telegram-apps/sdk-react";

export type ImpactStyle = "light" | "medium";
export type NotificationKind = "success" | "warning" | "error";

/** Тактильный отклик. Вне Telegram и на клиентах без поддержки все вызовы — no-op. */
export const haptics = {
  impact(style: ImpactStyle): void {
    hapticFeedback.impactOccurred.ifAvailable(style);
  },
  notify(kind: NotificationKind): void {
    hapticFeedback.notificationOccurred.ifAvailable(kind);
  },
  selection(): void {
    hapticFeedback.selectionChanged.ifAvailable();
  },
};
