import { Button, GroupList, GroupListItem, ResponsiveSelect, Skeleton, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ASSIGNMENTS_PAGE_SIZE,
  useDeleteStoreAssignment,
  useOperatorStoreAssignments,
  usePutStoreAssignment,
} from "@/entities/assignment";
import { useStoresOfRegions } from "@/entities/location";
import type { Operator } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";
import { StoreAssignConfirm } from "./StoreAssignConfirm";

interface Pending {
  mode: "add" | "remove";
  storeId: string;
  storeName: string;
}

/**
 * Постоянные маркеты оператора (Q-06): закрепление применяется к каждой новой волне. Добавить можно
 * маркет только из региона оператора; без `operators.manage` — только список.
 */
export function PermanentMarkets({
  operator,
  canManage,
}: {
  operator: Operator;
  canManage: boolean;
}) {
  const { t } = useTranslation();
  const assignments = useOperatorStoreAssignments(operator.id);
  const stores = useStoresOfRegions(
    operator.regions.map((region) => region.id),
    ASSIGNMENTS_PAGE_SIZE,
  );
  const put = usePutStoreAssignment();
  const remove = useDeleteStoreAssignment();
  const [pending, setPending] = useState<Pending | null>(null);

  if (assignments.isPending) return <Skeleton className="h-24" />;
  if (assignments.error) {
    return <QueryErrorState error={assignments.error} onRetry={() => void assignments.refetch()} />;
  }
  const assigned = assignments.data.items;
  const assignedIds = new Set(assigned.map((item) => item.store.id));
  const options = stores.items
    .filter((store) => !assignedIds.has(store.id))
    .map((store) => ({ value: store.id, label: store.name, meta: store.chain_name }));

  const confirm = async (applyToActiveWaves: boolean) => {
    if (!pending) return;
    if (pending.mode === "add") {
      await put.mutateAsync({
        storeId: pending.storeId,
        body: { operator_id: operator.id, apply_to_active_waves: applyToActiveWaves },
      });
      toast.success(t("operator_markets.added", { store: pending.storeName }));
    } else {
      await remove.mutateAsync({ storeId: pending.storeId, applyToActiveWaves });
      toast.success(t("operator_markets.removed", { store: pending.storeName }));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {assigned.length === 0 ? (
        <p className="text-body text-text-secondary">{t("operator_markets.empty")}</p>
      ) : (
        <GroupList variant="outline">
          {assigned.map((item) => (
            <GroupListItem
              key={item.id}
              title={item.store.name}
              meta={item.store.chain.name}
              value={
                canManage ? (
                  <Button
                    variant="link"
                    onClick={() =>
                      setPending({
                        mode: "remove",
                        storeId: item.store.id,
                        storeName: item.store.name,
                      })
                    }
                  >
                    {t("operator_markets.remove")}
                  </Button>
                ) : null
              }
            />
          ))}
        </GroupList>
      )}
      {canManage ? (
        <ResponsiveSelect
          title={t("operator_markets.add_title")}
          searchable
          placeholder={t("operator_markets.add_placeholder")}
          options={options}
          disabled={options.length === 0}
          onValueChange={(storeId) => {
            const store = stores.items.find((item) => item.id === storeId);
            if (store) setPending({ mode: "add", storeId, storeName: store.name });
          }}
        />
      ) : null}
      {canManage && stores.isLoaded && options.length === 0 ? (
        <p className="text-label text-text-secondary">
          {t(
            stores.items.length === 0
              ? "operator_markets.none_in_region"
              : "operator_markets.none_all_assigned",
          )}
        </p>
      ) : null}
      {pending ? (
        <StoreAssignConfirm
          mode={pending.mode}
          storeName={pending.storeName}
          onClose={() => setPending(null)}
          onConfirm={confirm}
        />
      ) : null}
    </div>
  );
}
