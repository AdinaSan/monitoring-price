import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";

/** Пометки индекса: «Черновик» — PI не только по утверждённым маркетам; «Загружено» — прошлая волна из Excel. */
export function SourceTag({ kind }: { kind: "draft" | "imported" }) {
  const { t } = useTranslation();
  return (
    <StatusTag status={kind === "draft" ? "in-progress" : "variant"} icon={false}>
      {t(kind === "draft" ? "indexes.tag_draft" : "indexes.tag_imported")}
    </StatusTag>
  );
}
