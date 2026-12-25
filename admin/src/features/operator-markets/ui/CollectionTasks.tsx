import {
  Button,
  GroupList,
  GroupListItem,
  ResponsiveSelect,
  Skeleton,
  StatusTag,
  toast,
} from "@pm/ui";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  useActiveWaves,
  useAssignTask,
  useFreeCollectionTasks,
  useOperatorCollectionTasks,
  useUnassignTask,
} from "@/entities/assignment";
import { TASK_TAG } from "@/entities/dashboard";
import type { Operator, Wave } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { amount, collectionLabels, LABEL_SEPARATOR } from "@/shared/lib/format-values";
import { MetaParts, QueryErrorState, TEXT_LINK_CLASS } from "@/shared/ui";
import { assignmentErrorText } from "../model/assignment-error";

interface ActiveTasksProps {
  waves: readonly Wave[];
  operator: Operator;
  canManage: boolean;
  fallback: ReactNode;
}

/** Маркеты оператора во всех идущих сборах одним списком и один выбор «Назначить свободный маркет». */
function ActiveTasks({ waves, operator, canManage, fallback }: ActiveTasksProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const mine = useOperatorCollectionTasks(waves, operator.id);
  const free = useFreeCollectionTasks(
    canManage ? waves : [],
    operator.regions.map((region) => region.id),
  );
  const assign = useAssignTask();
  const unassign = useUnassignTask();
  const labels = collectionLabels(waves, locale);
  const onError = (error: unknown) => toast.error(assignmentErrorText(error, t, locale));

  if (mine.error) return <QueryErrorState error={mine.error} onRetry={mine.refetch} />;
  if (!mine.isLoaded) return <Skeleton className="h-24" />;
  const options = free.items.map((item) => ({
    value: item.task.id,
    label: item.task.store.name,
    meta: [item.task.store.chain.name, labels.get(item.wave.id)].join(LABEL_SEPARATOR),
  }));

  return (
    <div className="flex flex-col gap-3">
      {mine.items.length === 0 ? (
        <p className="text-body text-text-secondary">{t("operator_markets.no_tasks")}</p>
      ) : (
        <GroupList variant="outline">
          {mine.items.map((item) => (
            <GroupListItem
              key={item.task.id}
              className="flex-wrap"
              title={
                <Link
                  to={reviewPath(item.wave.id, item.task.id)}
                  className={`${TEXT_LINK_CLASS} text-body-strong`}
                >
                  {item.task.store.name}
                </Link>
              }
              meta={
                <MetaParts
                  parts={[
                    labels.get(item.wave.id) ?? "",
                    t(`operator_profile.kind_${item.task.assignment_kind ?? "permanent"}`),
                    t("operator_profile.markets_rows", {
                      marked: amount(item.task.rows_marked, locale),
                      total: amount(item.task.rows_total, locale),
                    }),
                  ]}
                />
              }
              value={
                <span className="flex flex-wrap items-center justify-end gap-x-3">
                  <StatusTag status={TASK_TAG[item.task.status]}>
                    {t(`market_status.${item.task.status}`)}
                  </StatusTag>
                  {canManage && item.task.assignment_kind === "one_time" ? (
                    <Button
                      variant="link"
                      disabled={unassign.isPending}
                      aria-label={`${t("operator_markets.unassign")}: ${item.task.store.name}`}
                      onClick={() => unassign.mutate(item.task.id, { onError })}
                    >
                      {t("operator_markets.unassign")}
                    </Button>
                  ) : null}
                </span>
              }
            />
          ))}
        </GroupList>
      )}
      {canManage ? (
        <ResponsiveSelect
          title={t("operator_markets.assign_title")}
          searchable
          placeholder={t("operator_markets.assign_placeholder")}
          options={options}
          disabled={options.length === 0 || assign.isPending}
          onValueChange={(taskId) =>
            assign.mutate(
              { taskId, operatorId: operator.id },
              { onSuccess: () => toast.success(t("operator_markets.assigned")), onError },
            )
          }
        />
      ) : null}
      {canManage && free.isLoaded && options.length === 0 ? (
        <p className="text-label text-text-secondary">{t("operator_markets.none_free")}</p>
      ) : null}
      {mine.items.length === 0 ? fallback : null}
    </div>
  );
}

interface CollectionTasksProps {
  operator: Operator;
  /** Можно ли назначать и снимать: право `operators.manage` и оператор не в архиве. */
  canManage: boolean;
  /** Что показать, когда в идущих сборах у оператора ничего нет: маркеты его последнего сбора. */
  fallback: ReactNode;
}

/**
 * «Маркеты в сборе» профиля оператора: что он собирает сейчас, со статусом и ссылкой в «Проверку»,
 * разовое назначение (Q-06) — тут же: «Назначить свободный маркет» и «Снять».
 */
export function CollectionTasks({ operator, canManage, fallback }: CollectionTasksProps) {
  const { t } = useTranslation();
  const waves = useActiveWaves();
  if (waves.isPending) return <Skeleton className="h-24" />;
  if (waves.error) {
    return <QueryErrorState error={waves.error} onRetry={() => void waves.refetch()} />;
  }
  if (waves.data.items.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-body text-text-secondary">{t("operator_markets.no_waves")}</p>
        {fallback}
      </div>
    );
  }
  return (
    <ActiveTasks
      waves={waves.data.items}
      operator={operator}
      canManage={canManage}
      fallback={fallback}
    />
  );
}
