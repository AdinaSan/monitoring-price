import { StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import type { ReserveMode, StoreRole } from "@/shared/api";

interface StoreRoleTagProps {
  role: StoreRole;
  reserveMode: ReserveMode | null;
}

/** Роль маркета в сети и регионе: «Основной» или «Резервный · режим». */
export function StoreRoleTag({ role, reserveMode }: StoreRoleTagProps) {
  const { t } = useTranslation();
  if (role === "primary") {
    return (
      <StatusTag status="checked" icon={false}>
        {t("locations.role_primary")}
      </StatusTag>
    );
  }
  return (
    <StatusTag status="warning" icon={false}>
      {t(`locations.role_reserve_${reserveMode ?? "missing_only"}`)}
    </StatusTag>
  );
}
