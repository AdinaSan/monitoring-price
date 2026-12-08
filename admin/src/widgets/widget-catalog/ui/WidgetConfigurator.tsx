import { Button, Card, CardTitle } from "@pm/ui";
import type { ReactNode } from "react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useRegion } from "@/entities/region";
import { cleanFilters, effectiveFilters, WidgetBody } from "@/entities/widget";
import { useWidgetSettingsForm, WidgetSettingsFields } from "@/features/configure-widget";
import type { WidgetCatalogItem } from "@/shared/api";
import type { useAddWidget } from "../model/use-add-widget";

interface WidgetConfiguratorProps {
  item: WidgetCatalogItem;
  adder: ReturnType<typeof useAddWidget>;
  /** `true` — в колонке справа (карточки), `false` — внутри окна или шторки (без рамок). */
  framed: boolean;
}

function Block({
  framed,
  label,
  children,
}: {
  framed: boolean;
  label: string;
  children: ReactNode;
}) {
  if (framed) {
    return (
      <Card aria-label={label} className="gap-3">
        {children}
      </Card>
    );
  }
  return (
    <section aria-label={label} className="flex flex-col gap-3">
      {children}
    </section>
  );
}

/**
 * Правая колонка каталога (макет Widgets): «Предпросмотр» на живых данных с текущими настройками
 * и «Настройки виджета» — фильтры, размер, «Добавить на дашборд».
 */
export function WidgetConfigurator({ item, adder, framed }: WidgetConfiguratorProps) {
  const { t } = useTranslation();
  const { regionId } = useRegion();
  const { form, toSaved } = useWidgetSettingsForm(
    item,
    { size: item.default_size, filters: {} },
    t("widgets.sku.required"),
  );
  const filters = useWatch({ control: form.control, name: "filters" });
  const preview = effectiveFilters(item, cleanFilters(item, filters), regionId ?? null);
  const submit = form.handleSubmit((values) => adder.add(item.type, toSaved(values)));
  const title = t(`widgets.${item.type}.title`);

  return (
    <div className="flex flex-col gap-4">
      <Block framed={framed} label={t("widgets.preview")}>
        <span className="text-label text-text-secondary">{t("widgets.preview")}</span>
        {framed ? <CardTitle>{title}</CardTitle> : null}
        <WidgetBody key={item.type} item={item} filters={preview} />
      </Block>
      <Block framed={framed} label={t("widgets.settings_title")}>
        <h3 className="text-app-title">{t("widgets.settings_title")}</h3>
        <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <WidgetSettingsFields
            item={item}
            control={form.control}
            showErrors={form.formState.isSubmitted}
          />
          <Button
            type="submit"
            loading={adder.pending}
            disabled={!adder.layoutReady}
            className="w-full"
          >
            {t("widgets.add_to_dashboard")}
          </Button>
        </form>
      </Block>
    </div>
  );
}
