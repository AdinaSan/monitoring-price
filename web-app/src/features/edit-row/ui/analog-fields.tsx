import { Controller } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Field, Icon, Input, Segment, Textarea, appIcons, type SegmentOption } from "@pm/ui";
import { DEFAULT_PACK_UNIT, PACK_UNITS, packLabel } from "@/entities/sku";
import type { AppRow, PackUnit } from "@/shared/api/contracts/collection";
import { formatEan } from "@/shared/lib/barcode";
import { quantityInput } from "../model/quantity-input";
import type { RowEditor } from "../model/use-row-editor";
import { useErrorText } from "./use-error-text";

export interface AnalogFieldsProps {
  editor: RowEditor;
  row: AppRow;
  /** Штрихкод аналога из сканера (WA-7.02). */
  scanEan: string | null;
}

/**
 * Аналог вместо нашего SKU (макет CardAnalog, WA-4.01): бренд, фасовка на полке (количество и единица),
 * описание. Под фасовкой — наша фасовка, к которой сервер пересчитает цену. Из сканера — ещё штрихкод аналога.
 */
export function AnalogFields({ editor, row, scanEan }: AnalogFieldsProps) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { form } = editor;
  const unitLabel = (unit: PackUnit) => t(`app.pack_units.${unit}`);
  const units: SegmentOption<PackUnit>[] = PACK_UNITS.map((unit) => ({
    value: unit,
    label: unitLabel(unit),
  }));
  const save = () => editor.flush();

  return (
    <div className="flex flex-col gap-3">
      {scanEan ? (
        <p className="flex items-center gap-2 text-label text-text-secondary tnum">
          <Icon icon={appIcons.barcode} size="sm" />
          {t("app.scan.card_barcode", { ean: formatEan(scanEan) })}
        </p>
      ) : null}
      <Controller
        control={form.control}
        name="analogBrand"
        render={({ field, fieldState }) => (
          <Field
            label={t("sku.brand")}
            error={errorText(fieldState.error?.message)}
            disabled={editor.readOnly}
          >
            <Input
              autoComplete="off"
              enterKeyHint="next"
              value={field.value}
              onChange={field.onChange}
              onBlur={() => {
                field.onBlur();
                save();
              }}
            />
          </Field>
        )}
      />
      <div className="flex flex-col gap-2">
        <span className="text-label text-text-secondary">{t("app.card.analog_pack")}</span>
        <div className="flex items-stretch gap-2">
          <Controller
            control={form.control}
            name="analogQty"
            render={({ field, fieldState }) => (
              <Field
                label={t("sku.volume")}
                error={errorText(fieldState.error?.message)}
                disabled={editor.readOnly}
                className="w-28 flex-none"
              >
                <Input
                  inputMode="decimal"
                  autoComplete="off"
                  className="tnum"
                  value={field.value}
                  onChange={(event) =>
                    field.onChange(quantityInput(event.target.value, field.value))
                  }
                  onBlur={() => {
                    field.onBlur();
                    save();
                  }}
                />
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="analogUnit"
            render={({ field }) => (
              <Segment
                layout="block"
                className="flex-1"
                aria-label={t("app.card.analog_unit")}
                options={units}
                value={field.value === "" ? DEFAULT_PACK_UNIT : field.value}
                disabled={editor.readOnly}
                onValueChange={(next) => {
                  field.onChange(next);
                  save();
                }}
              />
            )}
          />
        </div>
        {row.sku.pack ? (
          <p className="text-label text-text-secondary">
            {t("app.card.our_pack", { pack: packLabel(row.sku.pack, unitLabel) })}
          </p>
        ) : null}
      </div>
      <Controller
        control={form.control}
        name="analogDescription"
        render={({ field }) => (
          <Field
            label={t("sku.description")}
            hint={t("app.card.optional")}
            disabled={editor.readOnly}
          >
            <Textarea
              rows={2}
              value={field.value}
              onChange={field.onChange}
              onBlur={() => {
                field.onBlur();
                save();
              }}
            />
          </Field>
        )}
      />
    </div>
  );
}
