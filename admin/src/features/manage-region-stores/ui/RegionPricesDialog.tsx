import { Button, ResponsiveDialog, ResponsiveSelect, type SelectOption } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useBasketVersions, useImportRegionPrices } from "@/entities/basket";
import { NONE, useOurStores } from "@/entities/location";
import { describeError, type BasketRegionStore, type RegionPricesResult } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import { ImportDropZone } from "@/features/xlsx-import";
import { cellErrors, REGION_FILE_HEADERS, type CellError } from "../model/cell-errors";
import { RegionPricesCellErrors } from "./RegionPricesCellErrors";
import { RegionPricesReport } from "./RegionPricesReport";

const OUR_STORES_PAGE_SIZE = 100;

interface RegionPricesDialogProps {
  basketId: string;
  /** Опорные магазины регионов: первый из них предлагается по умолчанию. */
  anchors: readonly BasketRegionStore[];
  onClose: () => void;
}

/**
 * Загрузка цен магазина Korzinka файлом региона: версия корзины (по умолчанию действующая), магазин, файл.
 * Применяется сразу, без предпросмотра; файл с ошибкой в ячейках не применяется и показывает адреса ошибок.
 */
export function RegionPricesDialog({ basketId, anchors, onClose }: RegionPricesDialogProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const versions = useBasketVersions(basketId, 1);
  const ours = useOurStores({ status: "active", page_size: OUR_STORES_PAGE_SIZE });
  const upload = useImportRegionPrices(basketId);
  const [pickedVersion, setPickedVersion] = useState<string | null>(null);
  const [pickedStore, setPickedStore] = useState<string | null>(null);
  const [result, setResult] = useState<RegionPricesResult | null>(null);
  const [errors, setErrors] = useState<CellError[]>([]);
  const [failure, setFailure] = useState<string | null>(null);

  const items = versions.data?.items ?? [];
  const versionId =
    pickedVersion ?? items.find((item) => item.status === "active")?.id ?? items[0]?.id ?? NONE;
  const storeId = pickedStore ?? anchors[0]?.our_store.id ?? NONE;
  const versionOptions: SelectOption[] = items.map((item) => ({
    value: item.id,
    label: `${t("baskets.version_n", { version: item.version })} · ${t(`baskets.version_${item.status}`)}`,
  }));
  const storeOptions: SelectOption[] = (ours.data?.items ?? []).map((item) => ({
    value: item.id,
    label: `${item.code} · ${item.name}`,
  }));
  const ready = versionId !== NONE && storeId !== NONE;

  const send = (file: File) => {
    setFailure(null);
    setErrors([]);
    upload.mutate(
      { versionId, ourStoreId: storeId, file },
      {
        onSuccess: setResult,
        onError: (error) => {
          const cells = cellErrors(error);
          setErrors(cells);
          setFailure(cells.length > 0 ? null : describeError(error, locale));
        },
      },
    );
  };
  const again = () => {
    setResult(null);
    setErrors([]);
    setFailure(null);
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && !upload.isPending && onClose()}
      title={t("region_prices.title")}
      description={t("region_prices.lead")}
      closeLabel={t("header.close")}
      dismissible={!upload.isPending}
      size="lg"
      footer={
        <Button variant="secondary" disabled={upload.isPending} onClick={onClose}>
          {t("region_prices.close")}
        </Button>
      }
    >
      {result ? (
        <RegionPricesReport result={result} onAgain={again} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <span className="text-label text-text-secondary">{t("region_prices.f_version")}</span>
              <ResponsiveSelect
                title={t("region_prices.f_version")}
                placeholder={t("region_prices.f_version")}
                options={versionOptions}
                value={versionId}
                disabled={upload.isPending}
                onValueChange={setPickedVersion}
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-label text-text-secondary">{t("region_prices.f_store")}</span>
              <ResponsiveSelect
                title={t("region_prices.f_store")}
                searchable
                placeholder={t("region_prices.pick_store")}
                options={storeOptions}
                value={storeId}
                disabled={upload.isPending}
                onValueChange={setPickedStore}
              />
            </div>
          </div>
          <p className="text-label text-text-secondary">
            {t("region_prices.columns_hint", {
              sap: REGION_FILE_HEADERS.sap_code,
              price: REGION_FILE_HEADERS.our_price,
              regular: REGION_FILE_HEADERS.our_regular_price,
            })}
          </p>
          {errors.length > 0 ? <RegionPricesCellErrors errors={errors} /> : null}
          <ImportDropZone onFile={send} disabled={!ready || upload.isPending} error={failure} />
          {ready ? null : (
            <p className="text-label text-text-secondary">{t("region_prices.pick_first")}</p>
          )}
        </div>
      )}
    </ResponsiveDialog>
  );
}
