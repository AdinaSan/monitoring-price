import { Banner, ChoiceCheckbox, ConfirmSheet } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocale } from "@/shared/i18n";
import { assignmentErrorText } from "../model/assignment-error";

interface StoreAssignConfirmProps {
  mode: "add" | "remove";
  storeName: string;
  onClose: () => void;
  /** `applyToActiveWaves` — переназначить «Не начатые» задания активных волн. */
  onConfirm: (applyToActiveWaves: boolean) => Promise<unknown>;
}

/** Подтверждение постоянного назначения или его снятия с выбором «применить к текущим волнам». */
export function StoreAssignConfirm({
  mode,
  storeName,
  onClose,
  onConfirm,
}: StoreAssignConfirmProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [apply, setApply] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setError(null);
    try {
      await onConfirm(apply);
    } catch (failure) {
      setError(assignmentErrorText(failure, t, locale));
      throw failure;
    }
  };

  return (
    <ConfirmSheet
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      variant={mode === "remove" ? "destructive" : "default"}
      title={t(`operator_markets.${mode}_title`)}
      description={t(`operator_markets.${mode}_text`, { store: storeName })}
      confirmLabel={t(`operator_markets.${mode}_confirm`)}
      cancelLabel={t("actions.cancel")}
      onConfirm={handleConfirm}
    >
      <div className="flex flex-col gap-3">
        <ChoiceCheckbox
          checked={apply}
          onCheckedChange={(value) => setApply(value === true)}
          label={t("operator_markets.apply_active")}
          meta={t("operator_markets.apply_active_hint")}
        />
        {error ? <Banner variant="error">{error}</Banner> : null}
      </div>
    </ConfirmSheet>
  );
}
