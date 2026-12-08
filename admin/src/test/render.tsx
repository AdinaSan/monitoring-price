import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { I18nextProvider } from "react-i18next";
import { RouterProvider, createMemoryRouter, type RouteObject } from "react-router";
import { UiKitProvider } from "@/app/providers/UiKitProvider";
import { i18n } from "@/shared/i18n";

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

/** Рендерит элемент с провайдерами приложения (i18n, Query, UiProvider) без роутера. */
export function renderWithProviders(ui: ReactElement, client = createTestQueryClient()) {
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <UiKitProvider>{ui}</UiKitProvider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}

/** Рендерит набор маршрутов в памяти с начальным адресом; возвращает роутер для проверки `router.state.location`. */
export function renderRoutes(
  routes: RouteObject[],
  initialEntry: string,
  client = createTestQueryClient(),
) {
  const router = createMemoryRouter(routes, { initialEntries: [initialEntry] });
  const view = renderWithProviders(<RouterProvider router={router} />, client);
  return { router, client, ...view };
}
