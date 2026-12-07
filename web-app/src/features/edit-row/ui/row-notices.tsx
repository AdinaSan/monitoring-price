import { useTranslation } from "react-i18next";
import { formatDelta, formatNumber } from "@pm/i18n";
import { Banner, Button, appIcons } from "@pm/ui";
import type { AppRow } from "@/shared/api/contracts/collection";
import { useLocale } from "@/shared/i18n/use-locale";
import { priceDeltaPercent, priceRatio } from "../model/price-delta";
import type { SaveStatus } from "../model/use-row-editor";
import { OfficeNotices } from "./office-notices";

const RATIO_FRACTION_DIGITS = 1;

export interface RowNoticesProps {
  row: AppRow;
  status: SaveStatus;
  onDismissConflict: () => void;
}

/**
 * Причины предупреждения словами: отклонение в процентах, «лишний ноль» (во сколько раз выше/ниже прошлой)
 * и «далеко от цены Korzinka» — без чисел: нашу цену API оператора не отдаёт.
 */
function useWarningLines(row: AppRow): string[] {
  const { t } = useTranslation();
  const locale = useLocale();
  const delta = priceDeltaPercent(row.shelf_price, row.previous);
  const ratio = priceRatio(row.shelf_price, row.previous);
  const lines: string[] = [];
  if (row.warnings.includes("price_deviation") && delta !== null) {
    lines.push(
      t("app.card.warn_deviation", { delta: formatDelta(delta, locale, { unit: "percent" }) }),
    );
  }
  if (row.warnings.includes("extra_zero") && ratio !== null) {
    const times = formatNumber(ratio >= 1 ? ratio : 1 / ratio, locale, RATIO_FRACTION_DIGITS);
    lines.push(t(ratio >= 1 ? "app.card.warn_zero_up" : "app.card.warn_zero_down", { times }));
  }
  if (row.warnings.includes("our_price_gap")) {
    lines.push(t("app.card.warn_our_price"));
  }
  return lines;
}

/**
 * Плашки карточки: сообщения офиса (возврат, «Проверено офисом», «Спасибо»), предупреждение о цене
 * (×10, отклонение) и конфликт версий («строку изменили, данные обновлены»).
 */
export function RowNotices({ row, status, onDismissConflict }: RowNoticesProps) {
  const { t } = useTranslation();
  const warningLines = useWarningLines(row);

  return (
    <>
      <OfficeNotices row={row} />
      {row.warnings.length > 0 ? (
        <Banner variant="warning" title={t("app.card.warn_title")}>
          {warningLines.map((line) => (
            <span key={line}>{line} </span>
          ))}
          {t("app.card.warn_photo")}
        </Banner>
      ) : null}
      {status === "conflict" ? (
        <Banner
          variant="info"
          icon={appIcons.refresh}
          title={t("app.card.conflict_title")}
          action={
            <Button variant="link" onClick={onDismissConflict}>
              {t("app.auth.close")}
            </Button>
          }
        >
          {t("app.card.conflict_text")}
        </Banner>
      ) : null}
    </>
  );
}
