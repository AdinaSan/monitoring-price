import { Skeleton } from "@pm/ui";
import { useDashboard } from "@/entities/dashboard";
import { QueryErrorState } from "@/shared/ui";
import { useDashboardScope } from "../model/use-dashboard-scope";
import { AttentionCard } from "./AttentionCard";
import { CollectionCard } from "./CollectionCard";
import { CoverageCard } from "./CoverageCard";
import { DashboardEmpty } from "./DashboardEmpty";
import { DashboardHeader } from "./DashboardHeader";
import { LiveCard } from "./LiveCard";
import { MatrixCard } from "./MatrixCard";

/**
 * «Дашборд» (Main, AD-5.06): ход последней (или выбранной) недели волн в регионе шапки — сбор по дням, покрытие,
 * матрица «маркет × корзина», «Требуют внимания» и «Сейчас в маркетах». Нет волн — «Волна ещё не началась».
 * Сетка 12 колонок с `lg`, ниже — одна колонка.
 */
export function DashboardBoard() {
  const { query, weeks, selected, select } = useDashboardScope();
  const { data, error, isPending, refetch } = useDashboard(query);

  let body;
  if (isPending) {
    body = (
      <div role="status" className="grid gap-6 lg:grid-cols-12">
        <Skeleton className="h-80 lg:col-span-8" />
        <Skeleton className="h-80 lg:col-span-4" />
      </div>
    );
  } else if (error) {
    body = <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;
  } else if (data.wave === null) {
    body = <DashboardEmpty />;
  } else {
    body = (
      <div className="grid gap-6 lg:grid-cols-12">
        <CollectionCard summary={data} className="lg:col-span-8" />
        <CoverageCard summary={data} className="lg:col-span-4" />
        <MatrixCard query={query} className="lg:col-span-7" />
        <AttentionCard query={query} className="lg:col-span-5" />
        <LiveCard query={query} className="lg:col-span-12" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <DashboardHeader
        wave={data?.wave ?? null}
        weeks={weeks}
        selected={selected}
        onSelectWeek={select}
      />
      {body}
    </div>
  );
}
