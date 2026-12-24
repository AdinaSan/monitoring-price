import { Button, GroupList, GroupListItem, ResponsiveSelect, Skeleton, toast } from "@pm/ui";
import { useTranslation } from "react-i18next";
import {
  useActiveWaves,
  useAssignTask,
  useUnassignTask,
  useFreeWaveTasks,
  useWaveTasks,
} from "@/entities/assignment";
import type { Operator, Wave } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { collectionLabel } from "@/shared/lib/format-values";
import { QueryErrorState } from "@/shared/ui";
import { assignmentErrorText } from "../model/assignment-error";

interface WaveTasksBlockProps {
  wave: Wave;
  operator: Operator;
  canManage: boolean;
}

/** Задания одной активной волны: мои (разовые можно снять) и свободные «Не начатые» маркеты его регионов. */
function WaveTasksBlock({ wave, operator, canManage }: WaveTasksBlockProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const mine = useWaveTasks(wave.id, { operator_id: operator.id });
  const free = useFreeWaveTasks(
    wave.id,
    operator.regions.map((region) => region.id),
  );
  const assign = useAssignTask();
  const unassign = useUnassignTask();
  const onError = (error: unknown) => toast.error(assignmentErrorText(error, t, locale));

  if (mine.isPending) return <Skeleton className="h-16" />;
  if (mine.error) return <QueryErrorState error={mine.error} onRetry={() => void mine.refetch()} />;
  const options = free.items.map((task) => ({
    value: task.id,
    label: task.store.name,
    meta: task.store.chain.name,
  }));

  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-label text-text-secondary">{collectionLabel(wave, locale)}</h4>
      {mine.data.items.length === 0 ? (
        <p className="text-body text-text-secondary">{t("operator_markets.no_tasks")}</p>
      ) : (
        <GroupList variant="outline">
          {mine.data.items.map((task) => (
            <GroupListItem
              key={task.id}
              title={task.store.name}
              meta={t(`operator_markets.kind_${task.assignment_kind ?? "permanent"}`)}
              value={
                canManage && task.assignment_kind === "one_time" ? (
                  <Button
                    variant="link"
                    disabled={unassign.isPending}
                    onClick={() => unassign.mutate(task.id, { onError })}
                  >
                    {t("operator_markets.unassign")}
                  </Button>
                ) : null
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
              {
                onSuccess: () => toast.success(t("operator_markets.assigned")),
                onError,
              },
            )
          }
        />
      ) : null}
      {canManage && free.isLoaded && options.length === 0 ? (
        <p className="text-label text-text-secondary">{t("operator_markets.none_free")}</p>
      ) : null}
    </div>
  );
}

/** Разовые назначения на задания активных волн (Q-06): перекрывают постоянное только в этой волне. */
export function OneTimeTasks({ operator, canManage }: { operator: Operator; canManage: boolean }) {
  const { t } = useTranslation();
  const waves = useActiveWaves();
  if (waves.isPending) return <Skeleton className="h-16" />;
  if (waves.error)
    return <QueryErrorState error={waves.error} onRetry={() => void waves.refetch()} />;
  if (waves.data.items.length === 0) {
    return <p className="text-body text-text-secondary">{t("operator_markets.no_waves")}</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      {waves.data.items.map((wave) => (
        <WaveTasksBlock key={wave.id} wave={wave} operator={operator} canManage={canManage} />
      ))}
    </div>
  );
}
