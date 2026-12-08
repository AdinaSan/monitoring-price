import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { shortDate } from "@/shared/lib/format-values";
import type { HistoryImportInfo } from "../model/import-view";

/** Прошлая волна: номер недели, найденные среди сетей блоки конкурентов и те, чьи цены не загрузятся. */
export function ImportHistoryInfo({ info }: { info: HistoryImportInfo }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <section className="flex flex-col gap-3" aria-label={t("xlsx_import.history_info")}>
      <h3 className="text-body-strong">
        {t("xlsx_import.history_wave", {
          number: info.number,
          date: shortDate(info.waveDate, locale),
        })}
      </h3>
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">
          {t("xlsx_import.history_competitors")}
        </span>
        <ul className="flex flex-wrap gap-2">
          {info.competitors.map((item) => (
            <li key={item.chain_id}>
              <StatusTag status="checked" icon={false}>
                {t("xlsx_import.column_item", { letter: item.letter, header: item.name })}
              </StatusTag>
            </li>
          ))}
        </ul>
      </div>
      {info.unknownCompetitors.length > 0 ? (
        <div className="flex flex-col gap-2">
          <span className="text-label text-text-secondary">{t("xlsx_import.history_unknown")}</span>
          <ul className="flex flex-wrap gap-2">
            {info.unknownCompetitors.map((item) => (
              <li key={item.letter}>
                <StatusTag status="warning">
                  {t("xlsx_import.column_item", { letter: item.letter, header: item.name })}
                </StatusTag>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
