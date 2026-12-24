import { rowStatusLabelKey } from "@pm/i18n";
import { appIcons, cn, Icon, StatusTag } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { ROW_TAG } from "@/entities/review";
import type { ReviewRow } from "@/shared/api";
import type { OpenRowPhotos } from "./RowPhotos";
import { RowDelta, RowValue } from "./RowValue";

export interface CompactRowsProps {
  rows: readonly ReviewRow[];
  selectedId: string | null;
  onOpen: (rowId: string) => void;
  onPhotos: OpenRowPhotos;
}

/** Аналог: бренд и описание одной строкой. */
function analogText(row: ReviewRow): string | null {
  const parts = [row.analog_brand, row.analog_description].filter(
    (part): part is string => part !== null && part !== "",
  );
  return row.availability === "analog" && parts.length > 0 ? parts.join(", ") : null;
}

/** Число фото строки; есть фото — кнопка, которая открывает просмотр. */
function PhotoCount({ row, onPhotos }: { row: ReviewRow; onPhotos: OpenRowPhotos }) {
  const { t } = useTranslation();
  const count = row.photos.length;
  const className =
    "flex min-h-tap w-12 shrink-0 items-center justify-center gap-1 text-label text-text-secondary tnum";
  const body = (
    <>
      <Icon icon={appIcons.photo} size="sm" />
      <span aria-hidden>{count}</span>
    </>
  );
  if (count === 0) {
    return (
      <span className={className}>
        {body}
        <span className="sr-only">{t("review_screen.photos_count", { count })}</span>
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-label={t("review_screen.open_photos", { count, name: row.sku.name })}
      onClick={() => onPhotos(row, 0)}
      className={cn(className, "cursor-zoom-in hover:text-ink focus-visible:focus-ring")}
    >
      {body}
    </button>
  );
}

/**
 * Короткий список строк (без замечаний, на доработке, не отмеченные): товар, что внёс оператор,
 * сравнение с прошлой ценой, статус и число фото. Строка открывает подробности, число фото — просмотр.
 */
export function CompactRows({ rows, selectedId, onOpen, onPhotos }: CompactRowsProps) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col divide-y divide-border">
      {rows.map((row) => {
        const analog = analogText(row);
        return (
          <li key={row.id} className="flex items-center gap-1">
            <button
              type="button"
              aria-current={row.id === selectedId}
              onClick={() => onOpen(row.id)}
              className={cn(
                "grid min-w-0 flex-1 min-h-tap grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2 text-left",
                "hover:bg-surface-2 focus-visible:focus-ring-inset aria-[current=true]:bg-surface-2",
                "sm:grid-cols-[minmax(0,1fr)_auto_9rem]",
              )}
            >
              <span className="flex min-w-0 flex-col">
                <span className="text-body-strong break-words">{row.sku.name}</span>
                <span className="text-label text-text-secondary break-words">
                  SAP {row.sku.code}
                  {analog ? ` · ${t("review_screen.analog_note", { text: analog })}` : ""}
                </span>
              </span>
              <span className="flex flex-col items-end">
                {row.status === "not_marked" ? null : <RowValue row={row} />}
                <RowDelta row={row} />
              </span>
              <span className="max-sm:col-span-2">
                <StatusTag status={ROW_TAG[row.status]}>
                  {t(rowStatusLabelKey(row.status))}
                </StatusTag>
              </span>
            </button>
            <PhotoCount row={row} onPhotos={onPhotos} />
          </li>
        );
      })}
    </ul>
  );
}
