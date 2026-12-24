import { formatPrice } from "@pm/i18n";
import { Button, Field, GroupList, GroupListItem, Input, StatusTag, toast } from "@pm/ui";
import { rowStatusLabelKey } from "@pm/i18n";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { isAcceptable, ROW_TAG, useAcceptRow, useThankRow } from "@/entities/review";
import { reviewErrorText } from "@/features/review-actions";
import type { ReviewRow } from "@/shared/api";
import { useLocale } from "@/shared/i18n/use-locale";
import { RowHistoryList } from "./RowHistoryList";
import { RowPromoHistory } from "./RowPromoHistory";

export interface RowPanelProps {
  row: ReviewRow;
  /** Строки маркета можно менять: маркет не передан на утверждение и есть право `review.edit`. */
  editable: boolean;
  onReturn: (row: ReviewRow) => void;
}

/** Панель строки (макет Review, вкладка «SKU»): цены, фото, комментарий, действия, промо конкурентов и история. */
export function RowPanel({ row, editable, onReturn }: RowPanelProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const accept = useAcceptRow();
  const thanks = useThankRow();
  const [price, setPrice] = useState("");
  const parsed = Number(price.replace(/\s/g, ""));
  const corrected = price.trim() !== "" && Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  const money = (value: number | null) => (value === null ? "—" : formatPrice(value, locale));
  const fail = (error: unknown) => toast.error(reviewErrorText(error, t, locale));

  const doAccept = (shelf: number | null) =>
    accept.mutate(
      {
        rowId: row.id,
        body: { version: row.version, ...(shelf === null ? {} : { shelf_price: shelf }) },
      },
      { onSuccess: () => setPrice(""), onError: fail },
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-section-title break-words">{row.sku.name}</h3>
        <span className="text-label text-text-secondary">SAP {row.sku.code}</span>
        <StatusTag status={ROW_TAG[row.status]}>{t(rowStatusLabelKey(row.status))}</StatusTag>
      </div>
      <GroupList>
        <GroupListItem title={t("review_screen.col_shelf")} value={money(row.shelf_price)} />
        <GroupListItem title={t("review_screen.col_last")} value={money(row.previous_price)} />
        <GroupListItem title={t("review_screen.fact_our")} value={money(row.our_price)} />
        <GroupListItem title={t("review_screen.regular")} value={money(row.regular_price)} />
      </GroupList>
      {row.comment ? (
        <div className="rounded-card bg-surface-2 p-3">
          <p className="text-label text-text-secondary">{t("review_screen.operator_comment")}</p>
          <p className="text-body break-words">{row.comment}</p>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        <p className="text-body-strong">{t("review_screen.photos")}</p>
        {row.photos.length === 0 ? (
          <p className="text-body text-text-secondary">{t("review_screen.no_photos")}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {row.photos.map((photo) => (
              <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer">
                <img
                  src={photo.thumb_url}
                  alt={row.sku.name}
                  className="size-20 rounded-field object-cover"
                />
              </a>
            ))}
          </div>
        )}
      </div>
      {editable ? (
        <div className="flex flex-col gap-2">
          {isAcceptable(row) ? (
            <Button onClick={() => doAccept(null)} loading={accept.isPending && corrected === null}>
              {t("review_screen.accept")}
            </Button>
          ) : null}
          {row.status !== "not_marked" ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Field label={t("review_screen.new_price")} className="flex-1">
                <Input
                  inputMode="numeric"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                />
              </Field>
              <Button
                variant="secondary"
                disabled={corrected === null}
                loading={accept.isPending && corrected !== null}
                onClick={() => doAccept(corrected)}
              >
                {t("review_screen.accept_with_price")}
              </Button>
            </div>
          ) : null}
          {row.status !== "not_marked" && row.status !== "rework" ? (
            <Button variant="secondary" onClick={() => onReturn(row)}>
              {t("review_screen.return")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {row.status !== "not_marked" ? (
        <Button
          variant="link"
          loading={thanks.isPending}
          onClick={() =>
            thanks.mutate(
              { rowId: row.id, comment: null },
              { onSuccess: () => toast.success(t("review_screen.thanks_sent")), onError: fail },
            )
          }
        >
          {t("review_screen.thanks")}
        </Button>
      ) : null}
      <div className="flex flex-col gap-2">
        <p className="text-body-strong">{t("widgets.promo_history.title")}</p>
        <RowPromoHistory skuId={row.sku.id} />
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-body-strong">{t("review_screen.history")}</p>
        <RowHistoryList rowId={row.id} />
      </div>
    </div>
  );
}
