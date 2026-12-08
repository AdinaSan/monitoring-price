import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { useUnauthorizedHandler } from "@/entities/session";
import { queryClient } from "@/shared/api/query-client";
import { i18n } from "@/shared/i18n";
import { QueryDevtools } from "./QueryDevtools";
import { UiKitProvider } from "./UiKitProvider";

/** Подписывает глобальный 401 на сброс сессии; рендерится внутри QueryClientProvider. */
function SessionEvents() {
  useUnauthorizedHandler();
  return null;
}

/** Корневые провайдеры: i18n → данные сервера → UI-кит (адаптивный режим, тултипы, тосты). */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <SessionEvents />
        <UiKitProvider>{children}</UiKitProvider>
        <QueryDevtools />
      </QueryClientProvider>
    </I18nextProvider>
  );
}
