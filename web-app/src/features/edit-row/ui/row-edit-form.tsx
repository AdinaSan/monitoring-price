import type { AppRow } from "@/shared/api/contracts/collection";
import type { RowEditor } from "../model/use-row-editor";
import { AnalogFields } from "./analog-fields";
import { AvailabilityField } from "./availability-field";
import { BazaarFields } from "./bazaar-fields";
import { CommentField } from "./comment-field";
import { PriceFields } from "./price-fields";
import { PromoFields } from "./promo-fields";
import { RowNotices } from "./row-notices";
import { RowPhotos } from "./row-photos";
import { RowSummary } from "./row-summary";

export interface RowEditFormProps {
  row: AppRow;
  editor: RowEditor;
  /** «+» в блоке фото: снять ценник этого SKU. */
  onAddPhoto: () => void;
  /** Штрихкод аналога, если карточку открыли из сканера. */
  scanEan?: string | null;
}

/**
 * Содержимое карточки SKU (WA-3.08/3.09, WA-4.01–4.03): плашки, сводка, наличие, аналог, диапазон
 * базара или цены, промо, комментарий. Кнопка «Следующий SKU» — на экране.
 */
export function RowEditForm({ row, editor, onAddPhoto, scanEan = null }: RowEditFormProps) {
  const { form } = editor;
  const hasInputError = Object.keys(form.formState.errors).length > 0;
  const availability = form.watch("availability");
  const range = form.watch("bazaarRange");
  const priced = availability !== "oos";
  const bazaar = editor.isBazaar && availability !== "analog";

  return (
    <form
      className="flex flex-col gap-4 px-4 pb-4"
      onSubmit={(event) => event.preventDefault()}
      noValidate
    >
      <RowNotices row={row} status={editor.status} onDismissConflict={editor.dismissConflict} />
      <RowSummary row={row} hasInputError={hasInputError} />
      <AvailabilityField editor={editor} />
      {availability === "analog" ? (
        <AnalogFields editor={editor} row={row} scanEan={scanEan} />
      ) : null}
      {priced && bazaar ? <BazaarFields editor={editor} /> : null}
      {priced && !(bazaar && range) ? <PriceFields editor={editor} row={row} /> : null}
      {priced && !(bazaar && range) ? <PromoFields editor={editor} /> : null}
      <CommentField editor={editor} />
      <RowPhotos row={row} onAdd={onAddPhoto} />
    </form>
  );
}
