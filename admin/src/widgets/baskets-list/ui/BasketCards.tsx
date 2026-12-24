import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { BasketTerms } from "@/entities/basket";
import type { BasketListProps } from "./basket-list-props";
import { basketPath } from "@/shared/config/routes";
import { BasketStatus, NextWaveCell, VersionCell } from "./BasketCells";

/** Карточки корзин (телефон): вся карточка — ссылка на страницу корзины, зона нажатия ≥ 44 px. */
export function BasketCards({ baskets, nextWaves }: BasketListProps) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-3">
      {baskets.map((basket) => (
        <li key={basket.id}>
          <Link
            to={basketPath(basket.id)}
            className="flex min-h-tap flex-col gap-2 rounded-card border border-border bg-surface-1 p-4 focus-visible:focus-ring"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-col">
                <span className="text-body-strong break-words">{basket.name}</span>
                <span className="text-label text-text-secondary tnum">{basket.code}</span>
              </div>
              <BasketStatus basket={basket} />
            </div>
            <div className="text-body">
              <BasketTerms basket={basket} />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-label text-text-secondary">
              <span>
                {t("baskets.col_next")}: <NextWaveCell next={nextWaves.get(basket.id)} />
              </span>
              <VersionCell basket={basket} />
              <span>
                {t("baskets.col_competitors")}: {basket.competitors_count}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
