import { reloadOnStaleChunk } from "@pm/ui";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/app/app";
import { Providers } from "@/app/providers";
import { createQueryClient } from "@/app/query-client";
import { bootstrapTelegram } from "@/app/telegram/init";
import { createSessionManager, createTokenStore, SessionProvider } from "@/entities/session";
import { createAppApi } from "@/shared/api/app";
import { createCollectionApi } from "@/shared/api/collection";
import { initMonitoring } from "@/shared/lib/monitoring";
import { getInitDataRaw } from "@/shared/lib/telegram";
import { initI18n, resolveInitialLocale } from "@/shared/i18n";
import "@/app/styles/index.css";

async function start(): Promise<void> {
  reloadOnStaleChunk();
  void initMonitoring();
  const container = document.getElementById("root");
  if (!container) throw new Error("#root not found");

  const telegram = await bootstrapTelegram();
  // Язык профиля (`operator.language`) применяется после входа, в `SessionGate`.
  const locale = await resolveInitialLocale({ telegramLanguageCode: telegram.languageCode });
  const i18n = await initI18n(locale);

  const tokens = createTokenStore();
  // Клиент и менеджер ссылаются друг на друга: клиент зовёт `refreshSession` менеджера на 401,
  // менеджер ходит через клиент. Связываем через ссылку, заполняемую сразу после создания менеджера.
  const refresh = { current: (): Promise<boolean> => Promise.resolve(false) };
  const api = await createAppApi({ getToken: tokens.get, refreshAuth: () => refresh.current() });
  const collectionApi = await createCollectionApi({
    getToken: tokens.get,
    refreshAuth: () => refresh.current(),
  });
  const manager = createSessionManager({ api, tokens, getInitData: getInitDataRaw });
  refresh.current = manager.refreshSession;

  createRoot(container).render(
    <StrictMode>
      <Providers queryClient={createQueryClient()} i18n={i18n} collectionApi={collectionApi}>
        <SessionProvider manager={manager}>
          <App inTelegram={telegram.inTelegram} />
        </SessionProvider>
      </Providers>
    </StrictMode>,
  );
}

void start();
