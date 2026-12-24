import { formatNumber, formatPercent } from "@pm/i18n";
import { useTranslation } from "react-i18next";
import { OperatorLink } from "@/entities/link";
import type { InputQualityWidget } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ratioOf } from "../parts/chart-style";
import { HBarList } from "../parts/HBarList";
import { ScrollList } from "../parts/ScrollList";
import { KpiRow } from "../parts/KpiRow";

const PERCENT_DIGITS = 1;
/** Доля ошибок, с которой полоса оператора подсвечивается цветом «Внимание» (макет: больше 5%). */
const ERROR_HIGHLIGHT_PERCENT = 5;

/** «Качество ввода»: предупреждения, возвраты на доработку и правки офиса — всего и по операторам. */
export function InputQualityView({ data }: { data: InputQualityWidget }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const percent = (value: number | null) =>
    value === null ? "—" : formatPercent(value, locale, value % 1 === 0 ? 0 : PERCENT_DIGITS);
  const errors = data.operators.map((item) => item.error_percent);

  return (
    <div className="flex grow flex-col gap-4">
      <KpiRow
        items={[
          {
            key: "warnings",
            label: t("widgets.view.with_warnings"),
            value: percent(data.total.warning_percent),
          },
          {
            key: "returned",
            label: t("widgets.view.returned"),
            value: formatNumber(data.total.returned, locale),
          },
          {
            key: "corrected",
            label: t("widgets.view.corrected"),
            value: formatNumber(data.total.corrected, locale),
          },
        ]}
      />
      <ScrollList label={t("widgets.view.errors")}>
        <HBarList
          label={t("widgets.view.errors")}
          items={data.operators.map((item) => ({
            key: item.operator.id,
            label: <OperatorLink operator={item.operator} />,
            title: item.operator.full_name,
            meta: `${t("widgets.view.with_warnings")}: ${percent(item.warning_percent)}`,
            value: percent(item.error_percent),
            ratio: ratioOf(item.error_percent, errors),
            tone: (item.error_percent ?? 0) > ERROR_HIGHLIGHT_PERCENT ? "warning" : "chart3",
          }))}
        />
      </ScrollList>
    </div>
  );
}
