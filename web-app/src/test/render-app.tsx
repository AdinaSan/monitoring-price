import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { SessionProvider, type SessionManager } from "@/entities/session";
import { initI18n } from "@/shared/i18n";

/** Рендер с реальным i18n (ru по умолчанию) и менеджером сессии. */
export async function renderWithSession(ui: ReactNode, manager: SessionManager) {
  const i18n = await initI18n("ru");
  return {
    i18n,
    ...render(
      <I18nextProvider i18n={i18n}>
        <SessionProvider manager={manager}>{ui}</SessionProvider>
      </I18nextProvider>,
    ),
  };
}
