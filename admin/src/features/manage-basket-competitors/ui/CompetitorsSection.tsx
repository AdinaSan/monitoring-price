import {
  appIcons,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Icon,
  IconButton,
  StatusTag,
  toast,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAddCompetitor, useBasketCompetitors, useRemoveCompetitor } from "@/entities/basket";
import type { Basket, BasketCompetitor } from "@/shared/api";
import { ArchivedTag, ConfirmAction, ListState } from "@/shared/ui";
import { ChainPickerDialog } from "./ChainPickerDialog";

interface CompetitorsSectionProps {
  basket: Basket;
  canEdit: boolean;
}

/** Конкуренты корзины: список сетей и базаров, добавление через поиск, удаление с подтверждением; действует со следующей волны. */
export function CompetitorsSection({ basket, canEdit }: CompetitorsSectionProps) {
  const { t } = useTranslation();
  const competitors = useBasketCompetitors(basket.id);
  const add = useAddCompetitor(basket.id);
  const remove = useRemoveCompetitor(basket.id);
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState<BasketCompetitor | null>(null);

  return (
    <Card aria-label={t("baskets.competitors_title")}>
      <CardHeader>
        <CardTitle>{t("baskets.competitors_title")}</CardTitle>
        {canEdit ? (
          <Button variant="secondary" onClick={() => setPicking(true)}>
            <Icon icon={appIcons.add} />
            {t("baskets.competitor_add")}
          </Button>
        ) : null}
        <CardDescription>{t("baskets.competitors_lead")}</CardDescription>
      </CardHeader>
      <ListState
        isPending={competitors.isPending}
        error={competitors.error}
        onRetry={() => void competitors.refetch()}
        items={competitors.data}
        isFiltered={false}
        onReset={() => undefined}
        emptyTitle={t("baskets.competitors_empty")}
        emptyText={t("baskets.rule_next_wave")}
        emptyAction={null}
      >
        {(items) => (
          <ul className="flex flex-col divide-y divide-border">
            {items.map((item) => (
              <li
                key={item.chain_id}
                className="flex min-h-tap items-center justify-between gap-3 py-2"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-body-strong break-words">{item.name}</span>
                  <span className="flex flex-wrap items-center gap-2 text-label text-text-secondary">
                    <StatusTag status={item.kind === "bazaar" ? "promo" : "variant"} icon={false}>
                      {t(`locations.kind_${item.kind}`)}
                    </StatusTag>
                    {item.archived ? <ArchivedTag /> : null}
                    {t("baskets.competitor_stores", { count: item.stores_bound })}
                  </span>
                </div>
                {canEdit ? (
                  <IconButton
                    icon={appIcons.delete}
                    label={t("baskets.competitor_remove", { name: item.name })}
                    onClick={() => setRemoving(item)}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </ListState>
      <ChainPickerDialog
        open={picking}
        onOpenChange={setPicking}
        title={t("baskets.competitor_add")}
        excludeIds={(competitors.data ?? []).map((item) => item.chain_id)}
        onPick={async (chain) => {
          await add.mutateAsync(chain.id);
          toast.success(t("baskets.competitor_added"));
        }}
      />
      <ConfirmAction
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t("baskets.competitor_remove_title", { name: removing?.name ?? "" })}
        description={t("baskets.competitor_remove_text")}
        confirmLabel={t("baskets.competitor_remove", { name: removing?.name ?? "" })}
        destructive
        successMessage={t("baskets.competitor_removed")}
        run={() => (removing ? remove.mutateAsync(removing.chain_id) : Promise.resolve())}
      />
    </Card>
  );
}
