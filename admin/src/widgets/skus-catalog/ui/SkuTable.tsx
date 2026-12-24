import {
  StatusTag,
  Table,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@pm/ui";
import { useTranslation } from "react-i18next";
import { formatPack, SkuSetTags } from "@/entities/catalog";
import { ArchivedTag } from "@/shared/ui";
import { SkuRowMenu } from "./SkuRowMenu";
import type { SkuListProps } from "./sku-list-props";

/** Таблица SKU (десктоп): код, наименование со спецификацией, наборы, категория, бренд, фасовка, штрихкод, источник. */
export function SkuTable({ skus, canManage, onAction }: SkuListProps) {
  const { t } = useTranslation();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("catalog.col_code")}</TableHead>
            <TableHead>{t("catalog.col_name")}</TableHead>
            <TableHead>{t("sku_sets.label")}</TableHead>
            <TableHead>{t("catalog.col_category")}</TableHead>
            <TableHead>{t("catalog.col_brand")}</TableHead>
            <TableHead numeric>{t("catalog.col_pack")}</TableHead>
            <TableHead>{t("catalog.col_ean")}</TableHead>
            <TableHead>{t("catalog.col_source")}</TableHead>
            <TableHead numeric>{t("catalog.col_baskets")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("settings_common.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {skus.map((sku) => (
            <TableRow key={sku.id} inactive={sku.archived_at !== null}>
              <TableCell className="whitespace-nowrap tnum">{sku.code}</TableCell>
              <TableCell>
                <p className="text-body-strong break-words">{sku.name}</p>
                {sku.spec ? (
                  <p className="text-label text-text-secondary">
                    {t("catalog.spec")}: {sku.spec}
                  </p>
                ) : null}
                {sku.archived_at ? <ArchivedTag /> : null}
              </TableCell>
              <TableCell>
                <SkuSetTags sets={sku.sets} empty="—" />
              </TableCell>
              <TableCell>{sku.category?.name_ru ?? "—"}</TableCell>
              <TableCell>
                {sku.brand ?? <span className="text-text-secondary">{t("catalog.no_brand")}</span>}
              </TableCell>
              <TableCell numeric>{formatPack(sku, t)}</TableCell>
              <TableCell className="whitespace-nowrap tnum">
                {sku.ean ?? (
                  <StatusTag status="warning" className="whitespace-nowrap">
                    {t("catalog.no_ean")}
                  </StatusTag>
                )}
              </TableCell>
              <TableCell>{t(`catalog.source_${sku.source}`)}</TableCell>
              <TableCell numeric>{sku.baskets_count}</TableCell>
              <TableCell className="text-right">
                {canManage ? <SkuRowMenu sku={sku} onAction={onAction} /> : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
