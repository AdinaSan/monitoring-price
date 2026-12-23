import { Banner, Skeleton } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { RegionsPicker, useRegions } from "@/entities/region";
import type { AdminRole } from "@/shared/api";
import { QueryErrorState } from "@/shared/ui";
import { RolePicker } from "./RolePicker";

interface StaffRegionsFieldProps {
  role: AdminRole;
  regionIds: readonly string[];
  /** «Все регионы» у менеджера или утверждающего. */
  allRegions: boolean;
  onRegionsChange: (ids: string[]) => void;
  onAllRegionsChange: (next: boolean) => void;
  /** Текст ошибки поля регионов (клиентская проверка или ответ сервера). */
  regionsError?: string;
}

interface RoleRegionFieldsProps extends StaffRegionsFieldProps {
  onRoleChange: (role: AdminRole) => void;
}

/**
 * Регионы сотрудника (RolesAssign): менеджеру и утверждающему нужен хотя бы один регион
 * (мультивыбор с поиском) или «Все регионы» (включая добавленные позже),
 * суперадмину регионы не назначаются — вместо них предупреждение о полном доступе.
 */
export function StaffRegionsField({
  role,
  regionIds,
  allRegions,
  onRegionsChange,
  onAllRegionsChange,
  regionsError,
}: StaffRegionsFieldProps) {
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
      <RegionsPicker
        regions={regions.data}
        value={regionIds}
        onChange={onRegionsChange}
        allRegions={allRegions}
        onAllRegionsChange={onAllRegionsChange}
        invalid={regionsError !== undefined}
      />
    );
  }

  return isSuper ? (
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
  );
}

/** Роль и регионы в окне редактирования сотрудника. */
export function RoleRegionFields({ onRoleChange, ...regions }: RoleRegionFieldsProps) {
  return (
    <>
      <RolePicker value={regions.role} onChange={onRoleChange} />
      <StaffRegionsField {...regions} />
    </>
  );
}
