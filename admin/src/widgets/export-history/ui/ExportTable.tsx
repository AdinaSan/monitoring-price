import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ExportStatusTag } from "@/entities/export";
import type { ExportJob } from "@/shared/api";
import { dateTime } from "@/shared/lib/format-values";
import { useLocale } from "@/shared/i18n";
import { ExportBasket, type ExportBasketProps } from "./ExportBasket";
import { ExportJobActions } from "./ExportJobActions";
import { ExportJobNote } from "./ExportJobNote";

export interface ExportListProps {
  jobs: readonly ExportJob[];
  params: (job: ExportJob) => string;
  basketOf: (job: ExportJob) => ExportBasketProps["basket"];
  onRevoke: (job: ExportJob) => void;
}

/** История выгрузок на широком экране: дата, параметры, автор, статус, действия. */
export function ExportTable({ jobs, params, basketOf, onRevoke }: ExportListProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("export_screen.col_date")}</TableHead>
            <TableHead>{t("export_screen.col_params")}</TableHead>
            <TableHead>{t("export_screen.col_who")}</TableHead>
            <TableHead>{t("export_screen.col_status")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("export_screen.col_actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job) => (
            <TableRow key={job.id}>
              <TableCell className="whitespace-nowrap tnum">
                {dateTime(job.created_at, locale)}
              </TableCell>
              <TableCell className="max-w-md">
                <span className="block break-words">{params(job)}</span>
                <ExportBasket basket={basketOf(job)} />
                {job.file_name ? (
                  <span className="block text-label text-text-secondary">{job.file_name}</span>
                ) : null}
              </TableCell>
              <TableCell>{job.created_by.full_name}</TableCell>
              <TableCell>
                <div className="flex flex-col items-start gap-1">
                  <ExportStatusTag status={job.status} />
                  <ExportJobNote job={job} />
                </div>
              </TableCell>
              <TableCell>
                <ExportJobActions job={job} onRevoke={onRevoke} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
