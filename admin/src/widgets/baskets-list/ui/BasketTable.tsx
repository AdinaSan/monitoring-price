import { Table, TableBody, TableCard, TableCell, TableHead, TableHeader, TableRow } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { BasketTerms } from "@/entities/basket";
import type { BasketListProps } from "./basket-list-props";
import { basketPath } from "@/shared/config/routes";
import { BasketStatus, NextWaveCell, VersionCell } from "./BasketCells";

/** Таблица корзин (десктоп): код и название ведут на страницу корзины. */
export function BasketTable({ baskets, nextWaves }: BasketListProps) {
  const { t } = useTranslation();
  return (
    <TableCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("baskets.col_basket")}</TableHead>
            <TableHead>{t("baskets.col_frequency")}</TableHead>
            <TableHead>{t("baskets.col_next")}</TableHead>
            <TableHead>{t("baskets.col_version")}</TableHead>
            <TableHead numeric>{t("baskets.col_competitors")}</TableHead>
            <TableHead>{t("baskets.col_status")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {baskets.map((basket) => (
            <TableRow key={basket.id} inactive={basket.archived_at !== null}>
              <TableCell>
                <Link
                  to={basketPath(basket.id)}
                  className="flex min-h-tap flex-col justify-center underline-offset-3 hover:underline focus-visible:focus-ring"
                >
                  <span className="text-body-strong break-words">{basket.name}</span>
                  <span className="text-label text-text-secondary tnum">{basket.code}</span>
                </Link>
              </TableCell>
              <TableCell>
                <BasketTerms basket={basket} />
              </TableCell>
              <TableCell>
                <NextWaveCell next={nextWaves.get(basket.id)} />
              </TableCell>
              <TableCell>
                <VersionCell basket={basket} />
              </TableCell>
              <TableCell numeric>
                {basket.competitors_count}
                <span className="block text-label text-text-secondary">
                  {t("baskets.stores_count", { count: basket.stores_count })}
                </span>
              </TableCell>
              <TableCell>
                <BasketStatus basket={basket} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableCard>
  );
}
