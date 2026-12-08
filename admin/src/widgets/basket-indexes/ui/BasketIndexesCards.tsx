import { useTranslation } from "react-i18next";
import { PiValue, SourceTag } from "@/entities/price-index";
import type { MatrixViewProps } from "./BasketIndexesTable";

/** «Конкурент × корзина» на телефоне: карточка сети, внутри — строки корзин с PI. */
export function BasketIndexesCards({ columns, rows, labels }: MatrixViewProps) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.chainId ?? ""} className="rounded-card border border-border bg-surface-1 p-4">
          <h3 className="text-body-strong">{labels.chain(row.chainId)}</h3>
          <dl className="mt-2 flex flex-col divide-y divide-border">
            {columns.map((column, index) => {
              const cell = row.cells[index];
              if (!cell) return null;
              return (
                <div key={column.basketId} className="flex items-start justify-between gap-3 py-2">
                  <dt className="flex flex-col items-start gap-1 text-body">
                    {labels.basket(column.basketId)}
                    {column.imported ? <SourceTag kind="imported" /> : null}
                  </dt>
                  <dd className="shrink-0">
                    <PiValue
                      pi={cell.pi}
                      found={cell.found}
                      total={cell.total}
                      analogShare={cell.analog_share}
                    />
                  </dd>
                </div>
              );
            })}
          </dl>
          {row.cells.every((cell) => cell === null) ? (
            <p className="text-label text-text-secondary">{t("indexes.not_in_basket")}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
