import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import type { i18n as I18n } from "i18next";
import { Toaster, UiProvider } from "@pm/ui";

/** Уведомления сверху: снизу экрана — панель действий и клавиатура. */
const TOAST_POSITION = "top-center";
import { CollectionApiProvider, type CollectionApi } from "@/shared/api/collection";

export interface ProvidersProps {
  queryClient: QueryClient;
  i18n: I18n;
  collectionApi: CollectionApi;
  children: ReactNode;
}

/** Корневые провайдеры: i18n, TanStack Query, UI-кит (`mode="mobile"` — шторки даже в Telegram Desktop). */
export function Providers({ queryClient, i18n, collectionApi, children }: ProvidersProps) {
  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <UiProvider mode="mobile">
          <CollectionApiProvider api={collectionApi}>{children}</CollectionApiProvider>
          <Toaster position={TOAST_POSITION} />
        </UiProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
