import {
  Button,
  Field,
  RadioGroup,
  RadioGroupItem,
  ResponsiveDialog,
  Textarea,
  toast,
} from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useReturnRow } from "@/entities/review";
import { RETURN_REASONS, type ReturnReason, type ReviewRow } from "@/shared/api";
import { useLocale } from "@/shared/i18n/use-locale";
import { reviewErrorText } from "../model/review-error";

/** Ограничение комментария — как у сервера (`REVIEW_COMMENT_MAX_LENGTH`). */
const COMMENT_MAX_LENGTH = 500;

export interface ReturnRowDialogProps {
  row: ReviewRow | null;
  onOpenChange: (open: boolean) => void;
}

/** «Вернуть на доработку» (макет ReviewReturn): причина и комментарий оператору. */
export function ReturnRowDialog({ row, onOpenChange }: ReturnRowDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const mutation = useReturnRow();
  const [reason, setReason] = useState<ReturnReason>("price");
  const [comment, setComment] = useState("");
  const needsComment = reason === "other" && comment.trim() === "";

  const submit = () => {
    if (row === null || needsComment) return;
    mutation.mutate(
      {
        rowId: row.id,
        body: {
          version: row.version,
          reason,
          comment: comment.trim() === "" ? null : comment.trim(),
        },
      },
      {
        onSuccess: () => {
          setComment("");
          onOpenChange(false);
        },
        onError: (error) => toast.error(reviewErrorText(error, t, locale)),
      },
    );
  };

  return (
    <ResponsiveDialog
      open={row !== null}
      onOpenChange={onOpenChange}
      title={t("review_screen.return_title")}
      description={row?.sku.name}
      closeLabel={t("header.close")}
      footer={
        <>
          <Button onClick={submit} loading={mutation.isPending} disabled={needsComment}>
            {t("review.send_operator")}
          </Button>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("actions.cancel")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <RadioGroup
          value={reason}
          onValueChange={(value) => {
            const next = RETURN_REASONS.find((item) => item === value);
            if (next) setReason(next);
          }}
          aria-label={t("review_screen.reason")}
        >
          {RETURN_REASONS.map((item) => (
            <label key={item} className="flex min-h-11 items-center gap-3">
              <RadioGroupItem value={item} />
              <span className="text-item">{t(`review.reason_${item}`)}</span>
            </label>
          ))}
        </RadioGroup>
        <Field
          label={t("review_screen.comment")}
          hint={t("review_screen.comment_optional")}
          error={needsComment ? t("review_screen.comment_required") : undefined}
        >
          <Textarea
            value={comment}
            maxLength={COMMENT_MAX_LENGTH}
            onChange={(event) => setComment(event.target.value)}
          />
        </Field>
      </div>
    </ResponsiveDialog>
  );
}
