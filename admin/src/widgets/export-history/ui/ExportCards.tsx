import { Card } from "@pm/ui";
import { ExportStatusTag } from "@/entities/export";
import { dateTime } from "@/shared/lib/format-values";
import { useLocale } from "@/shared/i18n";
import { ExportBasket } from "./ExportBasket";
import { ExportJobActions } from "./ExportJobActions";
import { ExportJobNote } from "./ExportJobNote";
import type { ExportListProps } from "./ExportTable";

/** История выгрузок на телефоне: карточки вместо таблицы. */
export function ExportCards({ jobs, params, basketOf, onRevoke }: ExportListProps) {
  const { locale } = useLocale();
  return (
    <ul className="flex flex-col gap-3">
      {jobs.map((job) => (
        <li key={job.id}>
          <Card className="gap-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-body-strong">{dateTime(job.created_at, locale)}</p>
                <p className="text-label text-text-secondary">{job.created_by.full_name}</p>
              </div>
              <ExportStatusTag status={job.status} />
            </div>
            <p className="text-body break-words">{params(job)}</p>
            <ExportBasket basket={basketOf(job)} />
            <ExportJobNote job={job} />
            <ExportJobActions job={job} onRevoke={onRevoke} />
          </Card>
        </li>
      ))}
    </ul>
  );
}
