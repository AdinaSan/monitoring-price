import { Outlet } from "react-router";
import { RegionProvider } from "@/entities/region";
import { RealtimeStatusContext } from "@/shared/lib/sse";
import { AppHeader } from "@/widgets/app-header";
import { useAdminEvents } from "../realtime/use-admin-events";
import { OfflineBanner } from "./OfflineBanner";
import { useHelpPreload } from "./use-help-preload";

/**
 * Каркас закрытой зоны: выбранный регион для всех экранов, шапка и область контента на фоне страницы.
 * `main` — контейнер для container queries: заголовок страницы подбирает кегль по ширине колонки.
 */
export function AppLayout() {
  const realtime = useAdminEvents();
  useHelpPreload();
  return (
    <RealtimeStatusContext value={realtime}>
      <RegionProvider>
        <div className="min-h-dvh bg-bg-page text-ink print:min-h-0 print:bg-transparent">
          <AppHeader />
          <main className="@container flex flex-col gap-4 px-4 py-6 md:px-6 lg:px-12 lg:py-8 print:p-0">
            <OfflineBanner />
            <Outlet />
          </main>
        </div>
      </RegionProvider>
    </RealtimeStatusContext>
  );
}
