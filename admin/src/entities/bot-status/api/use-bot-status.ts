import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/shared/api";

/** Как часто обновлять статус бота на открытой странице, мс (бот шлёт heartbeat раз в минуту). */
export const BOT_STATUS_REFETCH_MS = 30_000;

export const botStatusKeys = {
  all: ["bot-status"] as const,
};

/** Статус бота: онлайн по последнему heartbeat (`GET /admin/bot/status`). */
export function useBotStatus() {
  return useQuery({
    queryKey: botStatusKeys.all,
    queryFn: () => adminApi.getBotStatus(),
    refetchInterval: BOT_STATUS_REFETCH_MS,
  });
}
