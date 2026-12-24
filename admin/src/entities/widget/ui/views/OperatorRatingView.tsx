import { formatDuration, formatNumber, formatPercent } from "@pm/i18n";
import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { OperatorLink } from "@/entities/link";
import type { OperatorRatingWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ScrollList } from "../parts/ScrollList";

const SECONDS_PER_MINUTE = 60;
/** Доля предупреждений, с которой она подсвечивается тегом «Внимание» (макет: больше 5%). */
const WARNING_HIGHLIGHT_PERCENT = 5;
const ROW_CLASS =
  "grid grid-cols-4 gap-x-3 gap-y-1 py-2 @md:grid-cols-[minmax(0,1fr)_4rem_6rem_5rem_5rem] @md:items-center";

/** Подпись числа в узкой карточке, где строки заголовков нет (для скринридера она остаётся). */
function CellLabel({ text }: { text: string }) {
  return (
    <span aria-hidden className="text-caption text-text-secondary @md:hidden">
      {text}
    </span>
  );
}

/** «Рейтинг операторов» (макет Widgets): оператор, проверено SKU, время на визит, доля предупреждений и ошибок (по ней сортирует «Меньше ошибок»). */
export function OperatorRatingView({ data }: { data: OperatorRatingWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();

  return (
    <div className="flex grow flex-col gap-2">
      <ScrollList label={t("widgets.operator_rating.title")}>
        <div role="table" aria-label={t("widgets.operator_rating.title")} className="flex flex-col">
          <div
            role="row"
            className={`${ROW_CLASS} sr-only border-b border-border text-th text-text-secondary @md:not-sr-only`}
          >
            <span role="columnheader">{t("widgets.view.col_operator")}</span>
            <span role="columnheader" className="text-right">
              {t("widgets.view.col_rows")}
            </span>
            <span role="columnheader" className="text-right">
              {t("widgets.view.col_time")}
            </span>
            <span role="columnheader" className="text-right">
              {t("widgets.view.col_warn")}
            </span>
            <span role="columnheader" className="text-right">
              {t("widgets.view.col_errors")}
            </span>
          </div>
          {data.operators.map((item) => {
            const warn = item.warning_percent;
            return (
              <div
                key={item.operator.id}
                role="row"
                className={`${ROW_CLASS} border-b border-border last:border-b-0`}
              >
                <span role="cell" className="col-span-4 flex min-w-0 flex-col @md:col-span-1">
                  <span className="break-words text-body-strong">
                    <OperatorLink operator={item.operator} />
                  </span>
                  <span className="text-label text-text-secondary">
                    {t("widgets.view.stores", { count: item.stores })}
                  </span>
                </span>
                <span
                  role="cell"
                  className="flex flex-col justify-end text-body tnum @md:text-right"
                >
                  <CellLabel text={t("widgets.view.col_rows")} />
                  {formatNumber(item.rows, locale)}
                </span>
                <span
                  role="cell"
                  className="flex flex-col justify-end text-body tnum @md:text-right"
                >
                  <CellLabel text={t("widgets.view.col_time")} />
                  {item.average_visit_minutes === null
                    ? "—"
                    : formatDuration(item.average_visit_minutes * SECONDS_PER_MINUTE, locale)}
                </span>
                <span role="cell" className="flex flex-col items-end justify-end text-right">
                  <CellLabel text={t("widgets.view.col_warn")} />
                  {warn === null ? (
                    "—"
                  ) : warn > WARNING_HIGHLIGHT_PERCENT ? (
                    <StatusTag status="warning" icon={false}>
                      {formatPercent(warn, locale)}
                    </StatusTag>
                  ) : (
                    <span className="text-body tnum">{formatPercent(warn, locale)}</span>
                  )}
                </span>
                <span role="cell" className="flex flex-col justify-end text-right text-body tnum">
                  <CellLabel text={t("widgets.view.col_errors")} />
                  {item.error_percent === null ? "—" : formatPercent(item.error_percent, locale)}
                </span>
              </div>
            );
          })}
        </div>
      </ScrollList>
    </div>
  );
}
