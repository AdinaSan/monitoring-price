import { Banner, ResponsiveSelect, toast, type SelectOption } from "@pm/ui";
import { useState, type SyntheticEvent } from "react";
import { useTranslation } from "react-i18next";
import { useSetRegionStore } from "@/entities/basket";
import { NONE, useOurStores } from "@/entities/location";
import { describeError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { FormDialog } from "@/shared/ui";

/** Наших магазинов в одном регионе немного; столько просим за раз. */
const OUR_STORES_PAGE_SIZE = 100;
const FORM_ID = "region-store-form";

interface RegionStoreDialogProps {
  basketId: string;
  regionId: string;
  regionName: string;
  /** Текущий опорный магазин региона; `null` — не задан. */
  currentId: string | null;
  onClose: () => void;
}

/** Выбор опорного магазина Korzinka региона: только действующие наши магазины этого региона (сервер проверяет ещё раз). */
export function RegionStoreDialog({
  basketId,
  regionId,
  regionName,
  currentId,
  onClose,
}: RegionStoreDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const save = useSetRegionStore(basketId);
  const ours = useOurStores({
    region_id: regionId,
    status: "active",
    page_size: OUR_STORES_PAGE_SIZE,
  });
  const [picked, setPicked] = useState(currentId ?? NONE);
  const [error, setError] = useState<string | null>(null);
  const options: SelectOption[] = (ours.data?.items ?? []).map((item) => ({
    value: item.id,
    label: `${item.code} · ${item.name}`,
  }));

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (picked === NONE) return;
    setError(null);
    try {
      await save.mutateAsync({ regionId, ourStoreId: picked });
      toast.success(t("region_stores.saved"));
      onClose();
    } catch (failure) {
      setError(describeError(failure, locale));
    }
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("region_stores.dialog_title", { region: regionName })}
      description={t("region_stores.dialog_hint")}
      formId={FORM_ID}
      submitLabel={t("region_stores.save")}
      pending={save.isPending}
    >
      <form id={FORM_ID} onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
        {error ? <Banner variant="error">{error}</Banner> : null}
        <ResponsiveSelect
          title={t("region_stores.f_store")}
          searchable
          placeholder={t("region_stores.pick_store")}
          options={options}
          value={picked}
          onValueChange={setPicked}
        />
        {ours.data && options.length === 0 ? (
          <p className="text-label text-text-secondary">{t("region_stores.no_our_stores")}</p>
        ) : null}
      </form>
    </FormDialog>
  );
}
