import { Banner, Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { useRegions } from "@/entities/region";
import type { AdminRole } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";
import { RegionChips } from "./RegionChips";
import { RolePicker } from "./RolePicker";

interface RoleRegionFieldsProps {
  role: AdminRole;
  regionIds: readonly string[];
  onRoleChange: (role: AdminRole) => void;
  onRegionsChange: (ids: string[]) => void;
  /** Текст ошибки поля регионов (клиентская проверка или ответ сервера). */
  regionsError?: string;
}

/**
 * Роль и регионы сотрудника (RolesAssign): менеджеру и утверждающему нужен хотя бы один регион,
 * суперадмину регионы не назначаются — вместо них предупреждение о полном доступе.
 */
export function RoleRegionFields({
  role,
  regionIds,
  onRoleChange,
  onRegionsChange,
  regionsError,
}: RoleRegionFieldsProps) {
  const { t } = useTranslation();
  const regions = useRegions();
  const isSuper = role === "super";

  let regionsBody;
  if (regions.isPending) {
    regionsBody = <Skeleton className="h-11" />;
  } else if (regions.error) {
    regionsBody = <QueryErrorState error={regions.error} onRetry={() => void regions.refetch()} />;
  } else {
    regionsBody = (
      <RegionChips
        regions={regions.data}
        value={regionIds}
        onChange={onRegionsChange}
        invalid={regionsError !== undefined}
      />
    );
  }

  return (
    <>
      <RolePicker value={role} onChange={onRoleChange} />
      {isSuper ? (
        <Banner variant="error" title={t("staff.super_title")}>
          <span>{t("staff.super_text")}</span>
        </Banner>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="text-label text-text-secondary">{t("staff.regions_label")}</span>
          {regionsBody}
          {regionsError ? (
            <p role="alert" className="text-label text-brand-red">
              {regionsError}
            </p>
          ) : null}
        </div>
      )}
    </>
  );
}
