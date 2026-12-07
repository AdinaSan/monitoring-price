import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";

/** Тег «Архив» у записей справочников. */
export function ArchivedTag() {
  const { t } = useTranslation();
  return (
    <StatusTag status="not-started" icon={false}>
      {t("settings_common.archived")}
    </StatusTag>
  );
}
