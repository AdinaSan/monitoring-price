import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { ExportStatus } from "@/shared/api";
import { EXPORT_STATUS_TAG } from "../model/export-status";

export function ExportStatusTag({ status }: { status: ExportStatus }) {
  const { t } = useTranslation();
  return (
    <StatusTag status={EXPORT_STATUS_TAG[status]}>{t(`export_screen.status_${status}`)}</StatusTag>
  );
}
