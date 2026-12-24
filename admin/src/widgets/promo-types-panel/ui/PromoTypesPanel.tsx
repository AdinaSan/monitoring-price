import { appIcons, Button, Icon, Switch, toast, useIsMobile } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  useDeletePromoType,
  usePromoTypes,
  useReorderPromoTypes,
  useRestorePromoType,
  useUpdatePromoType,
} from "@/entities/system-setting";
import { useCanManageSettings } from "@/entities/session";
import { PromoTypeDialog } from "@/features/edit-promo-type";
import { describeError, type PromoDeleteOutcome, type PromoType } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ConfirmAction, HeadingHint, ListState } from "@/shared/ui";
import { moveId } from "../model/reorder";
import { PromoTypeRow } from "./PromoTypeRow";

type Dialog = { kind: "edit"; type: PromoType | null } | { kind: "delete"; type: PromoType };

function isOutcome(value: unknown): value is PromoDeleteOutcome {
  return value === "deleted" || value === "archived";
}

/** Типы промо (AD-2.06, SettingsParams): порядок = порядок в Mini App, правило индекса, поля ввода, видимость; удаление или архив. */
export function PromoTypesPanel() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isMobile = useIsMobile();
  const canManage = useCanManageSettings();
  const [showArchived, setShowArchived] = useState(false);
  const types = usePromoTypes(showArchived ? "all" : "active");
  const reorder = useReorderPromoTypes();
  const update = useUpdatePromoType();
  const remove = useDeletePromoType();
  const restore = useRestorePromoType();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  const target = dialog?.kind === "delete" ? dialog.type : null;

  const active = (types.data ?? []).filter((item) => item.archived_at === null);
  const move = async (from: number, to: number) => {
    const ids = moveId(
      active.map((item) => item.id),
      from,
      to,
    );
    if (ids.join() === active.map((item) => item.id).join()) return;
    try {
      await reorder.mutateAsync(ids);
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };
  const toggleVisible = async (type: PromoType, visible: boolean) => {
    try {
      await update.mutateAsync({ id: type.id, body: { is_visible: visible } });
    } catch (error) {
      toast.error(describeError(error, locale));
    }
  };
  const addButton = canManage ? (
    <Button variant="secondary" onClick={() => setDialog({ kind: "edit", type: null })}>
      <Icon icon={appIcons.add} />
      {t("promo_types.add")}
    </Button>
  ) : null;

  return (
    <section
      className="flex flex-col gap-4 rounded-card border border-border bg-surface-1 p-4 md:p-6"
      aria-label={t("promo_types.title")}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <HeadingHint
            title={t("promo_types.foot_title")}
            heading={<h2 className="text-section-title">{t("promo_types.title")}</h2>}
          >
            <p>{t("promo_types.foot")}</p>
          </HeadingHint>
          <p className="text-body text-text-secondary">{t("promo_types.lead")}</p>
        </div>
        {addButton}
      </div>
      <label className="flex min-h-tap items-center gap-2 text-body">
        <Switch checked={showArchived} onCheckedChange={setShowArchived} />
        {t("promo_types.show_archived")}
      </label>
      <ListState
        isPending={types.isPending}
        error={types.error}
        onRetry={() => void types.refetch()}
        items={types.data}
        isFiltered={false}
        onReset={() => undefined}
        emptyTitle={t("promo_types.empty_title")}
        emptyText={t("promo_types.empty_text")}
        emptyAction={addButton}
      >
        {(items) => (
          <ul className="flex flex-col gap-2" aria-busy={reorder.isPending}>
            {items.map((type) => (
              <PromoTypeRow
                key={type.id}
                type={type}
                index={active.findIndex((item) => item.id === type.id)}
                total={active.length}
                canManage={canManage}
                draggable={canManage && !isMobile && type.archived_at === null}
                onMove={(from, to) => void move(from, to)}
                onToggleVisible={(item, visible) => void toggleVisible(item, visible)}
                onEdit={(item) => setDialog({ kind: "edit", type: item })}
                onDelete={(item) => setDialog({ kind: "delete", type: item })}
                onRestore={(item) => void restore.mutateAsync(item.id)}
              />
            ))}
          </ul>
        )}
      </ListState>
      {dialog?.kind === "edit" ? <PromoTypeDialog type={dialog.type} onClose={close} /> : null}
      <ConfirmAction
        open={target !== null}
        onClose={close}
        title={t("promo_types.delete_title", { name: target?.name_ru ?? "" })}
        description={t("promo_types.delete_text")}
        confirmLabel={t("promo_types.delete")}
        destructive
        successMessage={(outcome) =>
          t(
            isOutcome(outcome) && outcome === "archived"
              ? "promo_types.outcome_archived"
              : "promo_types.outcome_deleted",
          )
        }
        run={() => (target ? remove.mutateAsync(target.id) : Promise.resolve())}
      />
    </section>
  );
}
