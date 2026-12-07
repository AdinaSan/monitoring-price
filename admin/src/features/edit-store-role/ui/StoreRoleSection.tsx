import { Banner, Button, ResponsiveSelect, toast, type SelectOption } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StoreRoleTag, useSetStoreRole, useStores } from "@/entities/location";
import {
  describeError,
  RESERVE_MODES,
  STORE_ROLES,
  type ReserveMode,
  type StoreDetail,
  type StoreRole,
} from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ConfirmAction } from "@/shared/ui";
import {
  buildRoleRequest,
  DEFAULT_RESERVE_MODE,
  displacedPrimary,
  isRoleChanged,
} from "../model/store-role";

/** Сколько маркетов сети в регионе просим для поиска текущего основного: основной один, запас на архивные. */
const SIBLINGS_PAGE_SIZE = 100;

interface StoreRoleSectionProps {
  store: StoreDetail;
  canManage: boolean;
}

/**
 * Роль маркета в своей сети и регионе: основной (его цены идут в PI) или резервный (полная корзина или только
 * SKU, которых нет у основного). Новый основной вытесняет прежнего в резервные — это показано в подтверждении.
 * Действует со следующих волн и заданий.
 */
export function StoreRoleSection({ store, canManage }: StoreRoleSectionProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const setRole = useSetStoreRole();
  const [role, setRoleValue] = useState<StoreRole>(store.role);
  const [mode, setMode] = useState<ReserveMode>(store.reserve_mode ?? DEFAULT_RESERVE_MODE);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const siblings = useStores({
    chain_id: store.chain_id,
    region_id: store.region_id,
    status: "active",
    page_size: SIBLINGS_PAGE_SIZE,
  });
  const displaced = displacedPrimary(siblings.data?.items ?? [], store, role);
  const changed = isRoleChanged(store, role, mode);
  const editable = canManage && store.archived_at === null;

  const roles: SelectOption[] = STORE_ROLES.map((value) => ({
    value,
    label: t(`locations.role_option_${value}`),
  }));
  const modes: SelectOption[] = RESERVE_MODES.map((value) => ({
    value,
    label: t(`locations.mode_${value}`),
  }));

  const save = () => setRole.mutateAsync({ id: store.id, body: buildRoleRequest(role, mode) });
  const saveDirect = async () => {
    setError(null);
    try {
      await save();
      toast.success(t("locations.role_saved"));
    } catch (failure) {
      setError(describeError(failure, locale));
    }
  };

  return (
    <section aria-label={t("locations.role_title")} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-body-strong">{t("locations.role_title")}</h3>
        <StoreRoleTag role={store.role} reserveMode={store.reserve_mode} />
      </div>
      <p className="text-label text-text-secondary">{t("locations.role_hint")}</p>
      {error ? <Banner variant="error">{error}</Banner> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <span className="text-label text-text-secondary">{t("locations.f_role")}</span>
          <ResponsiveSelect
            title={t("locations.f_role")}
            placeholder={t("locations.f_role")}
            options={roles}
            value={role}
            disabled={!editable}
            onValueChange={(next) =>
              setRoleValue(STORE_ROLES.find((item) => item === next) ?? role)
            }
          />
        </div>
        {role === "reserve" ? (
          <div className="flex flex-col gap-2">
            <span className="text-label text-text-secondary">{t("locations.f_reserve_mode")}</span>
            <ResponsiveSelect
              title={t("locations.f_reserve_mode")}
              placeholder={t("locations.f_reserve_mode")}
              options={modes}
              value={mode}
              disabled={!editable}
              onValueChange={(next) => setMode(RESERVE_MODES.find((item) => item === next) ?? mode)}
            />
          </div>
        ) : null}
      </div>
      <p className="text-label text-text-secondary">
        {role === "reserve" ? t(`locations.mode_hint_${mode}`) : t("locations.role_primary_hint")}
      </p>
      {editable ? (
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!changed}
            loading={setRole.isPending && !confirming}
            onClick={() => (displaced ? setConfirming(true) : void saveDirect())}
          >
            {t("locations.role_save")}
          </Button>
        </div>
      ) : null}
      <ConfirmAction
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t("locations.role_confirm_title", { name: store.name })}
        description={t("locations.role_confirm_text", { previous: displaced?.name ?? "" })}
        confirmLabel={t("locations.role_confirm_action")}
        successMessage={t("locations.role_saved")}
        run={save}
      />
    </section>
  );
}
