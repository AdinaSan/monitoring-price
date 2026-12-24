import { Banner, Button, ResponsiveDialog, toast } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCreateSku, useUpdateSku } from "@/entities/catalog";
import type { Sku } from "@/shared/api";
import { SkuForm } from "./SkuForm";
import { SkuSalesInfo } from "./SkuSalesInfo";

const FORM_ID = "sku-form";

interface SkuDialogProps {
  /** `null` — создание ручного SKU. */
  sku: Sku | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Окно «Добавить SKU вручную» / «Изменить SKU»; после создания показывает присвоенный сервером код `M-…`. */
export function SkuDialog({ sku, open, onOpenChange }: SkuDialogProps) {
  const { t } = useTranslation();
  const create = useCreateSku();
  const update = useUpdateSku();
  const [created, setCreated] = useState<Sku | null>(null);
  const pending = create.isPending || update.isPending;

  const close = (next: boolean) => {
    if (!next) setCreated(null);
    onOpenChange(next);
  };

  const footer = created ? (
    <Button onClick={() => close(false)}>{t("catalog.done")}</Button>
  ) : (
    <>
      <Button type="submit" form={FORM_ID} loading={pending}>
        {sku ? t("actions.save") : t("catalog.create_submit")}
      </Button>
      <Button variant="secondary" disabled={pending} onClick={() => close(false)}>
        {t("actions.cancel")}
      </Button>
    </>
  );

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={close}
      title={sku ? t("catalog.edit_title") : t("catalog.create_title")}
      description={
        sku ? t("catalog.edit_description", { code: sku.code }) : t("catalog.create_description")
      }
      closeLabel={t("header.close")}
      dismissible={!pending}
      size="lg"
      footer={footer}
    >
      {created ? (
        <Banner variant="info" title={t("catalog.created_title")}>
          <span>{t("catalog.created_text", { code: created.code, name: created.name })}</span>
        </Banner>
      ) : (
        <div className="flex flex-col gap-4">
          {sku ? <SkuSalesInfo skuId={sku.id} /> : null}
          <SkuForm
            id={FORM_ID}
            sku={sku}
            onSubmit={async (body) => {
              if (sku) {
                await update.mutateAsync({ id: sku.id, body });
                toast.success(t("catalog.saved"));
                close(false);
              } else {
                setCreated(await create.mutateAsync(body));
              }
            }}
          />
        </div>
      )}
    </ResponsiveDialog>
  );
}
