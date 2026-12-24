import { ChoiceCheckbox, ChoiceList } from "@pm/ui";
import { SkuSetTags } from "@/entities/catalog";
import type { Sku } from "@/shared/api";
import { MetaParts } from "@/shared/ui";
import { addSkus, removeSkus, toChosen, type ChosenSku } from "../model/goods";

interface SkuRowsProps {
  skus: readonly Sku[];
  value: readonly ChosenSku[];
  onChange: (value: readonly ChosenSku[]) => void;
}

/** Строки SKU с флажками: название, код и бренд, справа — в каких наборах SKU уже есть. */
export function SkuRows({ skus, value, onChange }: SkuRowsProps) {
  const chosen = new Set(value.map((sku) => sku.id));
  return (
    <ChoiceList className="px-4">
      {skus.map((sku) => (
        <div
          key={sku.id}
          className="flex items-center gap-3 border-b border-border last:border-b-0"
        >
          <ChoiceCheckbox
            className="min-w-0 flex-1 border-b-0"
            label={sku.name}
            meta={<MetaParts parts={[sku.code, sku.brand]} />}
            checked={chosen.has(sku.id)}
            onCheckedChange={(next) =>
              onChange(
                next === true ? addSkus(value, [toChosen(sku)]) : removeSkus(value, [sku.id]),
              )
            }
          />
          <SkuSetTags sets={sku.sets} />
        </div>
      ))}
    </ChoiceList>
  );
}
