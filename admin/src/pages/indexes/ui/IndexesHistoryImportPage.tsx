import { appIcons, Icon } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { XlsxImportFlow } from "@/features/xlsx-import";
import { indexesHistoryPath } from "@/shared/config/routes";
import { PageTitle } from "@/shared/ui";

const HISTORY_KIND = { type: "history" } as const;

/** Загрузка прошлой волны из Excel (формат upd.xlsx): тренды PI не начинаются с нуля. Право `settings.manage`. */
export function IndexesHistoryImportPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <Link
        to={indexesHistoryPath}
        className="inline-flex min-h-tap items-center gap-1 self-start text-body-strong focus-visible:focus-ring"
      >
        <Icon icon={appIcons.chevronLeft} />
        {t("xlsx_import.back_indexes")}
      </Link>
      <PageTitle>{t("xlsx_import.title_history")}</PageTitle>
      <p className="max-w-prose text-body text-text-secondary">{t("xlsx_import.lead_history")}</p>
      <XlsxImportFlow kind={HISTORY_KIND} />
    </div>
  );
}
