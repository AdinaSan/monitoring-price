import { useTranslation } from "react-i18next";
import { BasketLink } from "@/entities/link";
import { ChainName, SourceTag } from "@/entities/price-index";
import type { MatrixViewProps } from "./BasketIndexesTable";
import { MatrixCellValue } from "./MatrixCellValue";

/** «Конкурент × корзина» на телефоне: карточка сети, внутри — строки корзин с PI. */
export function BasketIndexesCards({ columns, rows, labels }: MatrixViewProps) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.chainId ?? ""} className="rounded-card border border-border bg-surface-1 p-4">
          <h3 className="text-body-strong">
            <ChainName id={row.chainId} labels={labels} />
          </h3>
          <dl className="mt-2 flex flex-col divide-y divide-border">
            {columns.map((column, index) => {
              const cell = row.cells[index];
              if (!cell || cell.kind === "absent") return null;
              return (
                <div key={column.basketId} className="flex items-start justify-between gap-3 py-2">
                  <dt className="flex flex-col items-start gap-1 text-body">
                    <BasketLink basketId={column.basketId}>
                      {labels.basket(column.basketId)}
                    </BasketLink>
                    {column.imported ? <SourceTag kind="imported" /> : null}
                  </dt>
                  <dd className="shrink-0">
                    <MatrixCellValue cell={cell} />
                  </dd>
                </div>
              );
            })}
          </dl>
          {row.cells.every((cell) => cell.kind === "absent") ? (
            <p className="text-label text-text-secondary">{t("indexes.not_in_basket")}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
