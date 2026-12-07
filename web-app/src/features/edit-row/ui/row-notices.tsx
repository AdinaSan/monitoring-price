import { useTranslation } from "react-i18next";
import { formatDelta, formatNumber } from "@pm/i18n";
import { Banner, Button, appIcons } from "@pm/ui";
import type { AppRow } from "@/shared/api/contracts/collection";
import { useLocale } from "@/shared/i18n/use-locale";
import { priceDeltaPercent, priceRatio } from "../model/price-delta";
import type { SaveStatus } from "../model/use-row-editor";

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
 * Плашки карточки: комментарий офиса («На доработке»), предупреждение о цене (×10, отклонение),
 * «Проверено офисом» (только чтение) и конфликт версий («строку изменили, данные обновлены»).
 */
export function RowNotices({ row, status, onDismissConflict }: RowNoticesProps) {
  const { t } = useTranslation();
  const warningLines = useWarningLines(row);
  const officeChecked = row.status === "office_checked";

  return (
    <>
      {row.office_comment ? (
        <div className="flex flex-col gap-1">
          <span className="text-label text-text-secondary">{t("app.card.office_comment")}</span>
          <p className="rounded-card bg-surface-2 p-3 text-body">{row.office_comment}</p>
        </div>
      ) : null}
      {officeChecked ? (
        <Banner variant="info" icon={appIcons.lock} title={t("row_status.office_checked")}>
          {t("app.card.office_locked")}
        </Banner>
      ) : null}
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
