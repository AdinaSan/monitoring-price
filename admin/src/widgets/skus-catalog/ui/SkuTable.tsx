import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { SkuSetTags } from "@/entities/catalog";
import { SkuIdentity } from "./SkuIdentity";
import { SkuRowMenu } from "./SkuRowMenu";
import { canOpenSku, type SkuListProps } from "./sku-list-props";

/** Таблица SKU (десктоп): товар с кодом, брендом и фасовкой, наборы, категория, штрихкод, число корзин. */
export function SkuTable({ skus, canManage, onAction }: SkuListProps) {
  const { t } = useTranslation();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("catalog.col_product")}</TableHead>
            <TableHead>{t("sku_sets.label")}</TableHead>
            <TableHead>{t("catalog.col_category")}</TableHead>
            <TableHead>{t("catalog.col_ean")}</TableHead>
            <TableHead numeric>{t("catalog.col_baskets")}</TableHead>
            <TableHead>
              <span className="sr-only">{t("settings_common.actions")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {skus.map((sku) => (
            <TableRow key={sku.id} inactive={sku.archived_at !== null}>
              <TableCell>
                <SkuIdentity
                  sku={sku}
                  onOpen={canOpenSku(sku, canManage) ? () => onAction("edit", sku) : null}
                />
              </TableCell>
              <TableCell>
                <SkuSetTags sets={sku.sets} empty="—" />
              </TableCell>
              <TableCell>{sku.category?.name_ru ?? "—"}</TableCell>
              <TableCell className="whitespace-nowrap tnum">
                {sku.ean ?? <span className="text-text-secondary">{t("catalog.no_ean")}</span>}
              </TableCell>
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
