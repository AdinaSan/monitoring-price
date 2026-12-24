import { appIcons, IconButton, ResponsiveMenu } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useRecalculatePi } from "@/entities/price-index";
import { hasPermission, useSession } from "@/entities/session";
import type { PiRecalculateResult } from "@/shared/api";
import { ConfirmAction } from "@/shared/ui";

interface RecalculatePiMenuProps {
  waveId: string;
  /** «KVI · волна 49» — что пересчитываем. */
  waveLabel: string;
  formulaVersion: number | null;
}

/**
 * «Пересчитать» официальный PI волны по действующей формуле (Q-48): после смены формулы в «Метриках».
 * Нужно редко, поэтому в меню «⋯». Только с правом `review.approve`; прежний снимок заменяется — поэтому через подтверждение.
 */
export function RecalculatePiMenu({ waveId, waveLabel, formulaVersion }: RecalculatePiMenuProps) {
  const { t } = useTranslation();
  const canRecalculate = hasPermission(useSession(), "review.approve");
  const recalculate = useRecalculatePi();
  const [open, setOpen] = useState(false);
  if (!canRecalculate) return null;
  return (
    <>
      <ResponsiveMenu
        title={t("indexes.more_actions")}
        aria-label={t("indexes.more_actions")}
        align="end"
        items={[
          {
            id: "recalc",
            label: t("indexes.recalc"),
            icon: appIcons.refresh,
            disabled: recalculate.isPending,
            onSelect: () => setOpen(true),
          },
        ]}
        trigger={<IconButton icon={appIcons.more} label={t("indexes.more_actions")} />}
      />
      <ConfirmAction
        open={open}
        onClose={() => setOpen(false)}
        title={t("indexes.recalc_title", { wave: waveLabel })}
        description={t("indexes.recalc_text", { version: formulaVersion ?? 1 })}
        confirmLabel={t("indexes.recalc")}
        run={() => recalculate.mutateAsync(waveId)}
        successMessage={(result) =>
          t("indexes.recalc_done", { count: isResult(result) ? result.snapshots : 0 })
        }
      />
    </>
  );
}

function isResult(value: unknown): value is PiRecalculateResult {
  return typeof value === "object" && value !== null && "snapshots" in value;
}
