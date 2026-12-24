import {
  appIcons,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Icon,
  StatusTag,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useBasketOperators } from "@/entities/basket";
import { regionsLabel } from "@/entities/region";
import type { Basket, BasketOperator } from "@/shared/api";
import { operatorPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { ListState, MetaParts } from "@/shared/ui";
import { BasketOperatorsDialog } from "./BasketOperatorsDialog";

function OperatorRow({ operator }: { operator: BasketOperator }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <li className="flex min-h-tap flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
      <div className="flex min-w-0 flex-col gap-1">
        <Link to={operatorPath(operator.id)} className="text-body-strong break-words underline">
          {operator.full_name}
        </Link>
        <span className="flex flex-wrap items-center gap-2 text-label text-text-secondary">
          <MetaParts
            parts={[
              regionsLabel({ regions: operator.regions, all_regions: false }, t, locale),
              t("baskets.operator_stores", { count: operator.stores_in_regions }),
            ]}
          />
        </span>
      </div>
      {operator.status === "disabled" ? (
        <StatusTag status="warning">{t("baskets.operator_disabled")}</StatusTag>
      ) : operator.stores_in_regions === 0 ? (
        <StatusTag status="warning">{t("baskets.operator_no_stores")}</StatusTag>
      ) : operator.status === "invited" ? (
        <StatusTag status="unchecked" icon={false}>
          {t("baskets.operator_invited")}
        </StatusTag>
      ) : null}
    </li>
  );
}

interface BasketOperatorsSectionProps {
  basket: Basket;
  canEdit: boolean;
}

/** Операторы корзины: кто собирает её маркеты, сколько маркетов в регионах каждого, и смена состава. */
export function BasketOperatorsSection({ basket, canEdit }: BasketOperatorsSectionProps) {
  const { t } = useTranslation();
  const operators = useBasketOperators(basket.id);
  const [editing, setEditing] = useState(false);
  const assign = (
    <Button variant="secondary" onClick={() => setEditing(true)}>
      <Icon icon={appIcons.add} />
      {t("baskets.operators_assign")}
    </Button>
  );
  const hasOperators = (operators.data?.length ?? 0) > 0;

  return (
    <Card aria-label={t("baskets.operators_title")}>
      <CardHeader>
        <CardTitle>{t("baskets.operators_title")}</CardTitle>
        {canEdit && hasOperators ? (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            {t("baskets.operators_change")}
          </Button>
        ) : null}
        <CardDescription>{t("baskets.operators_lead")}</CardDescription>
      </CardHeader>
      <ListState
        isPending={operators.isPending}
        error={operators.error}
        onRetry={() => void operators.refetch()}
        items={operators.data}
        isFiltered={false}
        onReset={() => undefined}
        emptyIcon={appIcons.users}
        emptyTitle={t("baskets.operators_empty")}
        emptyText={t("baskets.operators_empty_text")}
        emptyAction={canEdit ? assign : null}
      >
        {(items) => (
          <ul className="flex flex-col divide-y divide-border">
            {items.map((operator) => (
              <OperatorRow key={operator.id} operator={operator} />
            ))}
          </ul>
        )}
      </ListState>
      {editing ? (
        <BasketOperatorsDialog
          basketId={basket.id}
          current={operators.data ?? []}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </Card>
  );
}
