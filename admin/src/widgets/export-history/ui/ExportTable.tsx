import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ExportStatusTag } from "@/entities/export";
import type { ExportJob } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { dateTime } from "@/shared/lib/format-values";
import { ExportJobActions } from "./ExportJobActions";
import { ExportJobNote } from "./ExportJobNote";
import { ExportSubject, type ExportSubjectProps } from "./ExportSubject";

export interface ExportListProps {
  jobs: readonly ExportJob[];
  subject: (job: ExportJob) => ExportSubjectProps;
  onRevoke: (job: ExportJob) => void;
}

/** История выгрузок на широком экране: что выгружено, когда и кем, статус, действия. */
export function ExportTable({ jobs, subject, onRevoke }: ExportListProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("export_screen.col_what")}</TableHead>
            <TableHead>{t("export_screen.col_when")}</TableHead>
            <TableHead>{t("export_screen.col_status")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("export_screen.col_actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {jobs.map((job) => (
            <TableRow key={job.id}>
              <TableCell className="max-w-md">
                <ExportSubject {...subject(job)} />
              </TableCell>
              <TableCell>
                <span className="block whitespace-nowrap tnum">
                  {dateTime(job.created_at, locale)}
                </span>
                <span className="block text-label text-text-secondary">
                  {job.created_by.full_name}
                </span>
              </TableCell>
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
