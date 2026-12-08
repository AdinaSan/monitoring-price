import { Banner, Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { RegionPricesResult } from "@/shared/api";
import { RegionPricesColumns } from "./RegionPricesColumns";

interface RegionPricesReportProps {
  result: RegionPricesResult;
  onAgain: () => void;
}

/** Итог загрузки цен региона: сколько записано, какие колонки распознаны и пропущены, какие строки пропущены (SKU нет в версии корзины). */
export function RegionPricesReport({ result, onAgain }: RegionPricesReportProps) {
  const { t } = useTranslation();
  const skippedTitle = t("region_prices.skipped_title", { count: result.skipped.length });
  return (
    <div className="flex flex-col gap-4">
      <Banner variant="info" title={t("region_prices.done_title", { code: result.our_store.code })}>
        {t("region_prices.done_text", { count: result.updated })}
      </Banner>
      <RegionPricesColumns columns={result.columns} />
      {result.skipped.length > 0 ? (
        <section aria-label={skippedTitle} className="flex flex-col gap-2">
          <h3 className="text-body-strong">{skippedTitle}</h3>
          <p className="text-label text-text-secondary">{t("region_prices.skipped_text")}</p>
          <ul className="flex flex-col divide-y divide-border">
            {result.skipped.map((item) => (
              <li
                key={`${item.row}-${item.code}`}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2 text-body"
              >
                <span className="text-label text-text-secondary">
                  {t("region_prices.skipped_row", { row: item.row })}
                </span>
                <span className="break-all tnum">{item.code}</span>
                <span className="text-label text-text-secondary">
                  {t(`region_prices.reason_${item.reason}`)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <Button variant="secondary" className="self-start" onClick={onAgain}>
        {t("region_prices.again")}
      </Button>
    </div>
  );
}
