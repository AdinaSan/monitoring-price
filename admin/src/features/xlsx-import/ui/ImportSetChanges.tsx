import { useTranslation } from "react-i18next";
import { FILE_NAMES } from "../model/file-names";
import type { SkuSetChange } from "@/shared/api";

/** Как изменятся наборы, если применить файл справочника: «KVI: добавится 12, уйдёт 3, останется 87». */
export function ImportSetChanges({ changes }: { changes: readonly SkuSetChange[] }) {
  const { t } = useTranslation();
  return (
    <section aria-label={t("sku_sets.changes_title")} className="flex flex-col gap-2">
      <h3 className="text-body-strong">{t("sku_sets.changes_title")}</h3>
      <ul className="grid gap-2 text-body sm:grid-cols-2 xl:grid-cols-4">
        {changes.map((item) => (
          <li key={item.set} className="flex flex-col gap-1 rounded-card bg-surface-2 p-3">
            <span className="text-body-strong">{t(`sku_sets.name_${item.set}`)}</span>
            <span className="tnum">
              {item.added === 0 && item.removed === 0
                ? t("sku_sets.change_none", { kept: item.kept })
                : t("sku_sets.change", {
                    added: item.added,
                    removed: item.removed,
                    kept: item.kept,
                  })}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-label text-text-secondary">{t("sku_sets.changes_hint", FILE_NAMES)}</p>
    </section>
  );
}
