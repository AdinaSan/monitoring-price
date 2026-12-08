import { Banner, Button, GroupList, ResponsiveDialog, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  mapStaffError,
  RoleRegionFields,
  StaffIdentity,
  useUpdateStaff,
} from "@/entities/office-user";
import type { AdminRole, OfficeUser, UpdateOfficeUserRequest } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

const FORM_ID = "edit-staff-form";

interface EditStaffDialogProps {
  user: OfficeUser;
  onClose: () => void;
}

/**
 * Роль и регионы сотрудника (RolesAssign). Новая роль и регионы действуют сразу, без повторного входа.
 * Смена статуса — отдельное действие с подтверждением (`StaffStatusConfirm`), не здесь.
 */
export function EditStaffDialog({ user, onClose }: EditStaffDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const update = useUpdateStaff();
  const [role, setRole] = useState<AdminRole>(user.role);
  const [regionIds, setRegionIds] = useState<string[]>(user.regions.map((region) => region.id));
  const [allRegions, setAllRegions] = useState(user.role !== "super" && user.all_regions);
  const [regionsError, setRegionsError] = useState<string | undefined>();
  const [rootError, setRootError] = useState<string | null>(null);

  const handleSubmit = () => {
    setRootError(null);
    if (role !== "super" && !allRegions && regionIds.length === 0) {
      setRegionsError(t("staff.regions_required"));
      return;
    }
    setRegionsError(undefined);
    let body: UpdateOfficeUserRequest = { role, all_regions: true };
    if (role === "super") body = { role };
    else if (!allRegions) body = { role, all_regions: false, region_ids: regionIds };
    update.mutate(
      { id: user.id, body },
      {
        onSuccess: () => {
          toast.success(t("staff.updated", { name: user.full_name }));
          onClose();
        },
        onError: (error) => {
          const mapped = mapStaffError(error, t, locale);
          setRegionsError(mapped.fields.region_ids);
          setRootError(mapped.root);
        },
      },
    );
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={t("staff.edit_title")}
      closeLabel={t("header.close")}
      dismissible={!update.isPending}
      footer={
        <>
          <Button type="submit" form={FORM_ID} loading={update.isPending}>
            {t("actions.save")}
          </Button>
          <Button variant="secondary" disabled={update.isPending} onClick={onClose}>
            {t("actions.cancel")}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
        className="flex flex-col gap-4"
      >
        {rootError ? <Banner variant="error">{rootError}</Banner> : null}
        <GroupList>
          <div className="px-4 py-3">
            <StaffIdentity user={user} />
          </div>
        </GroupList>
        <RoleRegionFields
          role={role}
          regionIds={regionIds}
          allRegions={allRegions}
          onRoleChange={setRole}
          onRegionsChange={setRegionIds}
          onAllRegionsChange={setAllRegions}
          regionsError={regionsError}
        />
      </form>
    </ResponsiveDialog>
  );
}
