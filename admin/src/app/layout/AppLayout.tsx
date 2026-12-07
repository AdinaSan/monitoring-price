import { Outlet } from "react-router";
import { RegionProvider } from "@/entities/region";
import { RealtimeStatusContext } from "@/shared/lib/sse";
import { AppHeader } from "@/widgets/app-header";
import { useAdminEvents } from "../realtime/use-admin-events";

/** Каркас закрытой зоны: выбранный регион для всех экранов, шапка и область контента на фоне страницы. */
export function AppLayout() {
  const realtime = useAdminEvents();
  return (
    <RealtimeStatusContext value={realtime}>
      <RegionProvider>
        <div className="min-h-dvh bg-bg-page text-ink">
          <AppHeader />
          <main className="px-4 py-6 md:px-6 lg:px-12 lg:py-8">
            <Outlet />
          </main>
        </div>
      </RegionProvider>
    </RealtimeStatusContext>
  );
}
