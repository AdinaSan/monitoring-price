import { DashboardAnalytics, DashboardBoard } from "@/widgets/dashboard";
import { DashboardWidgets } from "@/widgets/dashboard-widgets";

/**
 * Страница `/` (право `dashboard.view`): сверху — что нужно сделать сегодня и как идут сборы, ниже —
 * свёрнутая секция «Графики и виджеты» с графиками недели и «Моими виджетами» из каталога (AD-7.01).
 */
export function DashboardPage() {
  return (
    <div className="flex flex-col gap-6">
      <DashboardBoard />
      <DashboardAnalytics>
        <DashboardWidgets />
      </DashboardAnalytics>
    </div>
  );
}
