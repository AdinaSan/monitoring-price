import { Button, ResponsiveDialog } from "@pm/ui";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { WidgetCatalogItem } from "@/shared/api";
import { useWidgetSettingsForm, type WidgetSettings } from "../model/use-settings-form";
import { WidgetSettingsFields } from "./WidgetSettingsFields";

interface WidgetSettingsDialogProps {
  item: WidgetCatalogItem;
  initial: WidgetSettings;
  skuName?: string;
  onClose: () => void;
  onSave: (settings: WidgetSettings) => void;
}

/** «Настройки виджета» на дашборде: фильтры и размер; окно на десктопе, шторка на телефоне. */
export function WidgetSettingsDialog({
  item,
  initial,
  skuName,
  onClose,
  onSave,
}: WidgetSettingsDialogProps) {
  const { t } = useTranslation();
  const formId = useId();
  const { form, toSaved } = useWidgetSettingsForm(item, initial, t("widgets.sku.required"));
  const submit = form.handleSubmit((values) => {
    onSave(toSaved(values));
    onClose();
  });

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t(`widgets.${item.type}.title`)}
      description={t("widgets.settings_title")}
      closeLabel={t("header.close")}
      footer={
        <>
          <Button type="submit" form={formId}>
            {t("actions.save")}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t("actions.cancel")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={(event) => void submit(event)}>
        <WidgetSettingsFields
          item={item}
          control={form.control}
          skuName={skuName}
          showErrors={form.formState.isSubmitted}
        />
      </form>
    </ResponsiveDialog>
  );
}
