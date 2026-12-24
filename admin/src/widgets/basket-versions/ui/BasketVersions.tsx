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
import { useBasketVersions, VERSION_TAG } from "@/entities/basket";
import type { Basket, BasketVersion } from "@/shared/api";
import { basketImportPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { dateTime, EMPTY_VALUE, shortDate } from "@/shared/lib/format-values";
import { ListPagination, ListState, MetaParts } from "@/shared/ui";
import { CompareDialog } from "./CompareDialog";
import { VersionItemsDialog } from "./VersionItemsDialog";

function VersionRow({ version, onOpen }: { version: BasketVersion; onOpen: () => void }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const period = version.sales_period_from
    ? t("baskets.sales_period", {
        from: shortDate(version.sales_period_from, locale),
        to: shortDate(version.sales_period_to, locale),
      })
    : t("baskets.sales_period_none");
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-body-strong">
            {t("baskets.version_n", { version: version.version })}
          </span>
          <StatusTag status={VERSION_TAG[version.status]}>
            {t(`baskets.version_${version.status}`)}
          </StatusTag>
        </span>
        <Button variant="secondary" onClick={onOpen}>
          {t("baskets.version_items")} · {version.items_count}
        </Button>
      </div>
      <p className="text-label text-text-secondary">
        <MetaParts
          parts={[
            version.valid_from
              ? t("baskets.valid_from", { date: shortDate(version.valid_from, locale) })
              : EMPTY_VALUE,
            period,
          ]}
        />
      </p>
      <p className="text-label text-text-secondary">
        <MetaParts
          parts={[
            t("baskets.created_by", {
              who: version.created_by?.full_name ?? EMPTY_VALUE,
              when: dateTime(version.created_at, locale),
            }),
            version.source_file_name,
          ]}
        />
      </p>
    </li>
  );
}

interface BasketVersionsProps {
  basket: Basket;
  canManage: boolean;
  /** Своё пояснение под заголовком (история состава из справочника). */
  lead?: string;
}

/** Версии корзины: статус, дата начала, период продаж, состав, кто и когда; сравнение двух версий; «Загрузить новую версию». */
export function BasketVersions({ basket, canManage, lead }: BasketVersionsProps) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const versions = useBasketVersions(basket.id, page);
  const [opened, setOpened] = useState<BasketVersion | null>(null);
  const [comparing, setComparing] = useState(false);
  const list = versions.data?.items ?? [];

  return (
    <Card aria-label={t("baskets.versions_title")}>
      <CardHeader>
        <CardTitle>{t("baskets.versions_title")}</CardTitle>
        {list.length >= 2 ? (
          <Button variant="secondary" onClick={() => setComparing(true)}>
            {t("baskets.version_compare")}
          </Button>
        ) : null}
        {canManage && basket.archived_at === null ? (
          <Button asChild>
            <Link to={basketImportPath(basket.id)}>
              <Icon icon={appIcons.upload} />
              {t("baskets.upload_version")}
            </Link>
          </Button>
        ) : null}
        <CardDescription>{lead ?? t("baskets.versions_lead")}</CardDescription>
      </CardHeader>
      <ListState
        isPending={versions.isPending}
        error={versions.error}
        onRetry={() => void versions.refetch()}
        items={versions.data?.items}
        isFiltered={false}
        onReset={() => undefined}
        emptyTitle={t("baskets.versions_empty")}
        emptyText={t("baskets.versions_empty_text")}
        emptyAction={null}
      >
        {(items) => (
          <div className="flex flex-col gap-3">
            <ul className="flex flex-col divide-y divide-border">
              {items.map((version) => (
                <VersionRow key={version.id} version={version} onOpen={() => setOpened(version)} />
              ))}
            </ul>
            {versions.data ? <ListPagination meta={versions.data.meta} onPage={setPage} /> : null}
          </div>
        )}
      </ListState>
      <VersionItemsDialog
        key={opened?.id ?? "closed"}
        basketId={basket.id}
        versionId={opened?.id ?? null}
        versionNumber={opened?.version ?? 0}
        onClose={() => setOpened(null)}
      />
      {comparing ? (
        <CompareDialog
          basketId={basket.id}
          versions={list}
          open
          onClose={() => setComparing(false)}
        />
      ) : null}
    </Card>
  );
}
