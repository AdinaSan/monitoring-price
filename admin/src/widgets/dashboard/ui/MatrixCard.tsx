import {
  Card,
  CardHeader,
  CardTitle,
  StatusTag,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useIsMobile,
} from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { TASK_TAG, useDashboardMatrix } from "@/entities/dashboard";
import type { DashboardMatrixRow, DashboardQuery, WaveWeek } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";

type Basket = WaveWeek["waves"][number]["basket"];

/** Статус задания как ссылка в «Проверку»; нет задания «маркет × корзина» — тире. */
function MatrixCell({ row, basket }: { row: DashboardMatrixRow; basket: Basket }) {
  const { t } = useTranslation();
  const cell = row.cells.find((item) => item.basket_id === basket.id);
  if (!cell) return <span className="text-text-tertiary">—</span>;
  const status = t(`market_status.${cell.status}`);
  return (
    <Link
      to={ROUTES.review}
      aria-label={t("dashboard_screen.matrix_cell", {
        store: row.store.name,
        basket: basket.code,
        status,
      })}
      className="inline-flex min-h-tap items-center no-underline focus-visible:focus-ring"
    >
      <StatusTag status={TASK_TAG[cell.status]}>{status}</StatusTag>
    </Link>
  );
}

const storeTitle = (row: DashboardMatrixRow) => `${row.store.chain_name} · ${row.store.name}`;

/** «Матрица покрытия» (Main): маркеты × корзины недели; на телефоне — карточка на маркет. */
export function MatrixCard({ query, className }: { query: DashboardQuery; className?: string }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { data, error, isPending, refetch } = useDashboardMatrix(query);
  const baskets = data?.wave?.waves.map((item) => item.basket) ?? [];

  let body;
  if (isPending) body = <RowsSkeleton />;
  else if (error) body = <QueryErrorState error={error} onRetry={() => void refetch()} />;
  else if (data.items.length === 0) {
    body = <p className="text-body text-text-secondary">{t("dashboard_screen.matrix_empty")}</p>;
  } else if (isMobile) {
    body = (
      <ul className="flex flex-col gap-3">
        {data.items.map((row) => (
          <li key={row.store.id} className="flex flex-col gap-1 rounded-field bg-surface-2 p-3">
            <span className="text-body-strong">{storeTitle(row)}</span>
            <ul className="flex flex-col">
              {baskets.map((basket) => (
                <li key={basket.id} className="flex items-center justify-between gap-3">
                  <span className="text-label text-text-secondary">{basket.code}</span>
                  <MatrixCell row={row} basket={basket} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    );
  } else {
    body = (
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("dashboard_screen.matrix_store")}</TableHead>
              {baskets.map((basket) => (
                <TableHead key={basket.id}>{basket.code}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((row) => (
              <TableRow key={row.store.id}>
                <TableCell className="text-body-strong">{storeTitle(row)}</TableCell>
                {baskets.map((basket) => (
                  <TableCell key={basket.id}>
                    <MatrixCell row={row} basket={basket} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>{t("dashboard_screen.matrix_title")}</CardTitle>
      </CardHeader>
      {body}
    </Card>
  );
}
