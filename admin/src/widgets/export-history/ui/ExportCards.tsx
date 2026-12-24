import { Card } from "@pm/ui";
import { ExportStatusTag } from "@/entities/export";
import { useLocale } from "@/shared/i18n";
import { dateTime } from "@/shared/lib/format-values";
import { ExportJobActions } from "./ExportJobActions";
import { ExportJobNote } from "./ExportJobNote";
import { ExportSubject } from "./ExportSubject";
import type { ExportListProps } from "./ExportTable";

/** История выгрузок на телефоне: карточки вместо таблицы. */
export function ExportCards({ jobs, subject, onRevoke }: ExportListProps) {
  const { locale } = useLocale();
  return (
    <ul className="flex flex-col gap-3">
      {jobs.map((job) => (
        <li key={job.id}>
          <Card className="gap-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <ExportSubject {...subject(job)} />
              <ExportStatusTag status={job.status} />
            </div>
            <p className="text-label text-text-secondary">
              {dateTime(job.created_at, locale)} · {job.created_by.full_name}
            </p>
            <ExportJobNote job={job} />
            <ExportJobActions job={job} onRevoke={onRevoke} />
          </Card>
        </li>
      ))}
    </ul>
  );
}
