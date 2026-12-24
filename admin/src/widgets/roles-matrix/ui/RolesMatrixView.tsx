import { useIsMobile } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { HeadingHint, QueryErrorState, RowsSkeleton } from "@/shared/ui";
import { useRolesMatrix } from "../api/use-roles-matrix";
import { MatrixCards } from "./MatrixCards";
import { MatrixTable } from "./MatrixTable";

const SKELETON_ROWS = 6;

/** «Что может каждая роль» (RolesMatrix): только чтение; таблица на десктопе, карточки на телефоне. */
export function RolesMatrixView() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { data, error, isPending, refetch } = useRolesMatrix();

  if (isPending) return <RowsSkeleton rows={SKELETON_ROWS} />;
  if (error)
    return <QueryErrorState error={error} onRetry={() => void refetch()} variant="block" />;

  return (
    <section className="flex flex-col gap-4" aria-label={t("staff.tab_matrix")}>
      <HeadingHint
        title={t("matrix.four_eyes_title")}
        heading={<h2 className="text-body-strong">{t("matrix.four_eyes_title")}</h2>}
      >
        <p>{t("matrix.four_eyes_text")}</p>
      </HeadingHint>
      {isMobile ? <MatrixCards matrix={data} /> : <MatrixTable matrix={data} />}
    </section>
  );
}
