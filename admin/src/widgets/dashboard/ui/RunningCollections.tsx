import { Card, CardHeader, CardTitle, ProgressBar, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { DashboardNow, DashboardNowCollection } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { collectionLabels } from "@/shared/lib/format-values";
import { collectedOf, DEADLINE_TAG, deadlineOf } from "../model/deadline";

interface RowProps {
  collection: DashboardNowCollection;
  label: string;
  serverTime: string;
}

function CollectionRow({ collection, label, serverTime }: RowProps) {
  const { t } = useTranslation();
  const { total, approved } = collection.tasks;
  const collected = collectedOf(collection);
  const deadline = deadlineOf(collection, serverTime);
  return (
    <li>
      <Link
        to={reviewPath(collection.wave_id)}
        className="grid min-h-tap items-center gap-3 rounded-card border border-border bg-surface-1 p-4 text-ink no-underline hover:bg-surface-2 focus-visible:focus-ring md:grid-cols-12 md:gap-6"
      >
        <span className="text-body-strong break-words md:col-span-3">{label}</span>
        <ProgressBar
          value={collected}
          max={total}
          aria-label={label}
          label={t("dashboard_screen.running_progress", { count: total, collected, approved })}
          className="min-w-0 md:col-span-6"
        />
        <StatusTag
          status={DEADLINE_TAG[deadline]}
          className="justify-self-start md:col-span-3 md:justify-self-end"
        >
          {deadline === "left"
            ? t("dashboard_screen.deadline_left", { count: collection.days_left ?? 0 })
            : t(`dashboard_screen.deadline_${deadline}`)}
        </StatusTag>
      </Link>
    </li>
  );
}

/** «Сборы сейчас»: идущие сборы и закрытые с неутверждёнными маркетами; строка открывает сбор в «Проверке». */
export function RunningCollections({ now }: { now: DashboardNow }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const labels = collectionLabels(
    now.collections.map((item) => ({ ...item, id: item.wave_id })),
    locale,
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("dashboard_screen.running_title")}</CardTitle>
      </CardHeader>
      <ul className="flex flex-col gap-3">
        {now.collections.map((collection) => (
          <CollectionRow
            key={collection.wave_id}
            collection={collection}
            label={labels.get(collection.wave_id) ?? collection.basket.code}
            serverTime={now.server_time}
          />
        ))}
      </ul>
    </Card>
  );
}
