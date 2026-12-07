import { appIcons, Icon, Input, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { regionName, useRegions } from "@/entities/region";
import {
  ADMIN_ROLES,
  USER_STATUSES,
  SEARCH_MAX_LENGTH,
  type AdminRole,
  type UserStatus,
} from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { FILTER_ANY, type StaffFilterValues } from "../model/use-staff-filters";

interface StaffFiltersProps {
  values: StaffFilterValues;
  onChange: (patch: Partial<StaffFilterValues>) => void;
}

function isRole(value: string): value is AdminRole {
  return ADMIN_ROLES.some((role) => role === value);
}

function isStatus(value: string): value is UserStatus {
  return USER_STATUSES.some((status) => status === value);
}

/** Поиск и фильтры списка сотрудников: роль, регион, статус. На телефоне — в столбик, список выбора — шторкой. */
export function StaffFilters({ values, onChange }: StaffFiltersProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const regions = useRegions();

  const roleOptions: SelectOption[] = [
    { value: FILTER_ANY, label: t("staff.all_roles") },
    ...ADMIN_ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) })),
  ];
  const statusOptions: SelectOption[] = [
    { value: FILTER_ANY, label: t("staff.all_statuses") },
    ...USER_STATUSES.map((status) => ({ value: status, label: t(`staff_status.${status}`) })),
  ];
  const regionOptions: SelectOption[] = [
    { value: FILTER_ANY, label: t("region.all") },
    ...(regions.data ?? []).map((region) => ({
      value: region.id,
      label: regionName(region, locale),
    })),
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="relative">
        <Icon
          icon={appIcons.search}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-secondary"
        />
        <Input
          type="search"
          aria-label={t("staff.search_label")}
          placeholder={t("staff.search_placeholder")}
          maxLength={SEARCH_MAX_LENGTH}
          value={values.q}
          onChange={(event) => onChange({ q: event.target.value })}
          className="pl-10"
        />
      </div>
      <ResponsiveSelect
        title={t("staff.filter_role")}
        placeholder={t("staff.all_roles")}
        options={roleOptions}
        value={values.role}
        onValueChange={(next) => onChange({ role: isRole(next) ? next : FILTER_ANY })}
      />
      <ResponsiveSelect
        title={t("staff.filter_region")}
        placeholder={t("region.all")}
        options={regionOptions}
        value={values.region}
        onValueChange={(next) => onChange({ region: next })}
      />
      <ResponsiveSelect
        title={t("staff.filter_status")}
        placeholder={t("staff.all_statuses")}
        options={statusOptions}
        value={values.status}
        onValueChange={(next) => onChange({ status: isStatus(next) ? next : FILTER_ANY })}
      />
    </div>
  );
}
