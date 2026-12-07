import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { isRegionFileColumn, REGION_FILE_HEADERS, type CellError } from "../model/cell-errors";

/** Ошибки в ячейках файла региона: строка и колонка; файл с ошибками не применяется. */
export function RegionPricesCellErrors({ errors }: { errors: readonly CellError[] }) {
  const { t } = useTranslation();
  return (
    <Banner variant="error" title={t("region_prices.cells_title", { count: errors.length })}>
      <ul className="flex flex-col gap-1">
        {errors.map((item) => (
          <li key={`${item.row}-${item.column}`} className="break-words">
            {t("region_prices.cell_error", {
              row: item.row,
              column: isRegionFileColumn(item.column)
                ? REGION_FILE_HEADERS[item.column]
                : item.column,
            })}
          </li>
        ))}
      </ul>
      <p>{t("region_prices.cells_text")}</p>
    </Banner>
  );
}
