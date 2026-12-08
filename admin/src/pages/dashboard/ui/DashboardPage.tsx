import { DashboardBoard } from "@/widgets/dashboard";
import { DashboardWidgets } from "@/widgets/dashboard-widgets";

/**
 * Страница `/` (право `dashboard.view`): ход недели волн, матрица, внимание, «Сейчас в маркетах»
 * и ниже — «Мои виджеты» из каталога (AD-7.01).
 */
export function DashboardPage() {
  return (
    <div className="flex flex-col gap-8">
      <DashboardBoard />
      <DashboardWidgets />
    </div>
  );
}
