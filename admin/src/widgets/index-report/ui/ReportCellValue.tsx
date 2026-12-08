import { useTranslation } from "react-i18next";
import { PiValue } from "@/entities/price-index";
import type { ReportCell } from "../model/report-matrix";

/** Ячейка отчёта: PI с покрытием и, у категорий и КМ, «дешевле N · дороже M · равно K». */
export function ReportCellValue({
  cell,
  align = "end",
}: {
  cell: ReportCell;
  align?: "start" | "end";
}) {
  const { t } = useTranslation();
  return (
    <span className={align === "end" ? "flex flex-col items-end gap-0.5" : "flex flex-col gap-0.5"}>
      <PiValue
        pi={cell.pi}
        found={cell.found}
        total={cell.total}
        analogShare={cell.analogShare}
        align={align}
      />
      {cell.compare ? (
        <span className="text-caption text-text-secondary tnum">
          {t("indexes.compare_line", cell.compare)}
        </span>
      ) : null}
    </span>
  );
}
