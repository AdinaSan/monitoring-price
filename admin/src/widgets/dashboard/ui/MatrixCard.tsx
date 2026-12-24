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
import { BasketLink, MarketReviewLink } from "@/entities/link";
import { TASK_TAG, useDashboardMatrix } from "@/entities/dashboard";
import type { DashboardMatrixRow, DashboardQuery } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { type WaveColumn, waveColumns } from "../model/wave-columns";

/** Статус задания как ссылка в «Проверку»; нет задания «маркет × волна» — тире. */
function MatrixCell({ row, column }: { row: DashboardMatrixRow; column: WaveColumn }) {
  const { t } = useTranslation();
  const cell = row.cells.find((item) => item.wave_id === column.id);
  if (!cell) return <span className="text-text-tertiary">—</span>;
  const status = t(`market_status.${cell.status}`);
  return (
    <Link
      to={reviewPath(cell.wave_id, cell.task_id)}
      aria-label={t("dashboard_screen.matrix_cell", {
        store: row.store.name,
        basket: column.label,
        status,
      })}
      className="inline-flex min-h-tap items-center no-underline focus-visible:focus-ring"
    >
      <StatusTag status={TASK_TAG[cell.status]}>{status}</StatusTag>
    </Link>
  );
}

/** Маркет → «Проверка» этого маркета в первом сборе недели; остальные сборы открывают ячейки. */
function StoreTitle({ row }: { row: DashboardMatrixRow }) {
  const title = `${row.store.chain_name} · ${row.store.name}`;
  const [cell] = row.cells;
  if (!cell) return title;
  return (
    <MarketReviewLink waveId={cell.wave_id} taskId={cell.task_id}>
      {title}
    </MarketReviewLink>
  );
}

/** «Матрица покрытия» (Main): маркеты × волны корзин недели; на телефоне — карточка на маркет. */
export function MatrixCard({ query, className }: { query: DashboardQuery; className?: string }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { locale } = useLocale();
  const { data, error, isPending, refetch } = useDashboardMatrix(query);
  const columns = waveColumns(data?.wave?.waves ?? [], locale);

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
            <span className="text-body-strong">
              <StoreTitle row={row} />
            </span>
            <ul className="flex flex-col">
              {columns.map((column) => (
                <li key={column.id} className="flex items-center justify-between gap-3">
                  <span className="text-label text-text-secondary">
                    <BasketLink basketId={column.basketId}>{column.label}</BasketLink>
                  </span>
                  <MatrixCell row={row} column={column} />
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
              {columns.map((column) => (
                <TableHead key={column.id}>
                  <BasketLink basketId={column.basketId}>{column.label}</BasketLink>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((row) => (
              <TableRow key={row.store.id}>
                <TableCell className="text-body-strong">
                  <StoreTitle row={row} />
                </TableCell>
                {columns.map((column) => (
                  <TableCell key={column.id}>
                    <MatrixCell row={row} column={column} />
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
