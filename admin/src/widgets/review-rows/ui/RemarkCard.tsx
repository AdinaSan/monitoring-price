import { Banner, Button, Field, Input, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SkuLink } from "@/entities/link";
import { hasRemark, useAcceptRow } from "@/entities/review";
import { reviewErrorText } from "@/features/review-actions";
import type { ReviewRow } from "@/shared/api";
import { useLocale } from "@/shared/i18n/use-locale";
import { type OpenRowPhotos, RowPhotos } from "./RowPhotos";
import { useRemarkReasons } from "./remark-reasons";
import { useRowFormat } from "./use-row-format";

export interface RemarkCardProps {
  row: ReviewRow;
  /** Строки маркета можно менять: есть право и маркет не передан на утверждение. */
  editable: boolean;
  onReturn: (row: ReviewRow) => void;
  onOpen: (rowId: string) => void;
  onPhotos: OpenRowPhotos;
  /** Решение уже принято, карточку открыли, чтобы его изменить: «Отмена» закрывает её. */
  onCancel?: () => void;
}

/** «12 500» → 12500; пусто или не целое положительное — null. */
function parsePrice(text: string): number | null {
  const value = Number(text.replace(/\s/g, ""));
  return text.trim() !== "" && Number.isInteger(value) && value > 0 ? value : null;
}

/**
 * Строка с замечанием системы (макет «Проверка»): причина словами, цена конкурента рядом с прошлой
 * и нашей, фото ценника и три действия — цена верная, исправить цену, вернуть оператору. У решённой
 * строки остаются действия, которые меняют решение.
 */
export function RemarkCard({
  row,
  editable,
  onReturn,
  onOpen,
  onPhotos,
  onCancel,
}: RemarkCardProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const format = useRowFormat();
  const reasons = useRemarkReasons();
  const accept = useAcceptRow();
  const [fixing, setFixing] = useState(false);
  const [price, setPrice] = useState("");
  const corrected = parsePrice(price);
  const canAccept = row.status !== "office_checked";
  const canReturn = row.status !== "rework";

  const doAccept = (shelf: number | null) =>
    accept.mutate(
      {
        rowId: row.id,
        body: { version: row.version, ...(shelf === null ? {} : { shelf_price: shelf }) },
      },
      {
        onSuccess: () => {
          setFixing(false);
          setPrice("");
          if (shelf !== null) toast.success(t("review_screen.price_fixed"));
        },
        onError: (error) => toast.error(reviewErrorText(error, t, locale)),
      },
    );

  const facts: [string, string][] = [
    [t("review_screen.fact_competitor"), format.money(row.shelf_price)],
    [t("review_screen.fact_previous"), format.money(row.previous_price)],
    [
      t("review_screen.fact_our"),
      row.our_price === null ? t("review_screen.our_price_none") : format.money(row.our_price),
    ],
  ];

  return (
    <article
      aria-label={row.sku.name}
      className="flex flex-col gap-3 rounded-card border border-border bg-surface-1 p-4"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-item font-bold break-words">
          <SkuLink skuId={row.sku.id}>{row.sku.name}</SkuLink>
        </h3>
        <span className="text-label text-text-secondary">SAP {row.sku.code}</span>
      </div>
      {hasRemark(row) ? (
        <Banner variant="warning">
          {reasons(row).map((reason) => (
            <p key={reason}>{reason}</p>
          ))}
        </Banner>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          {facts.map(([label, value], index) => (
            <div key={label} className="flex flex-col">
              <dt className="text-label text-text-secondary">{label}</dt>
              <dd className={index === 0 ? "text-item font-bold tnum" : "text-body tnum"}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <RowPhotos row={row} onPhotos={onPhotos} className="sm:ml-auto" />
      </div>
      {row.comment ? (
        <p className="rounded-field bg-surface-2 p-3 text-body break-words">
          <span className="text-label text-text-secondary">
            {t("review_screen.operator_comment")}:{" "}
          </span>
          {row.comment}
        </p>
      ) : null}
      {editable && fixing ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label={t("review_screen.fix_price_label")} className="sm:w-48">
            <Input
              autoFocus
              inputMode="numeric"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && corrected !== null) doAccept(corrected);
              }}
            />
          </Field>
          <Button
            disabled={corrected === null}
            loading={accept.isPending}
            onClick={() => doAccept(corrected)}
          >
            {t("actions.save")}
          </Button>
          <Button variant="ghost" onClick={() => setFixing(false)}>
            {t("actions.cancel")}
          </Button>
        </div>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {editable && !fixing ? (
          <>
            {canAccept ? (
              <Button variant="secondary" loading={accept.isPending} onClick={() => doAccept(null)}>
                {t("review_screen.price_ok")}
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => setFixing(true)}>
              {t("review_screen.fix_price")}
            </Button>
            {canReturn ? (
              <Button variant="ghost" onClick={() => onReturn(row)}>
                {t("review_screen.return_short")}
              </Button>
            ) : null}
            {onCancel ? (
              <Button variant="ghost" onClick={onCancel}>
                {t("actions.cancel")}
              </Button>
            ) : null}
          </>
        ) : null}
        <Button
          variant="link"
          className="sm:ml-auto"
          aria-label={t("review_screen.details_of", { name: row.sku.name })}
          onClick={() => onOpen(row.id)}
        >
          {t("review_screen.details")}
        </Button>
      </div>
    </article>
  );
}
