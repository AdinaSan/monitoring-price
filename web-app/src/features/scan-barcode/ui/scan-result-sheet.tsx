import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Banner, Button, ResponsiveDialog, StatusTag, type StatusTagStatus } from "@pm/ui";
import type { ScanHandoff } from "@/entities/scan";
import type { AppRow, PackUnit } from "@/shared/api/contracts/collection";
import type { ScanResult, ScanResultKind } from "@/shared/api/contracts/scan";
import { formatEan } from "@/shared/lib/barcode";
import { analogTitle } from "../model/scan-view";
import { AnalogRowPicker } from "./analog-row-picker";
import { ScanDetails, type ScanDetail } from "./scan-details";

export interface ScanResultSheetProps {
  open: boolean;
  /** Последний результат скана: остаётся, пока шторка закрывается, чтобы она не мигала пустой. */
  result: ScanResult | null;
  /** Строки текущего задания. */
  rows: readonly AppRow[];
  linking: boolean;
  linkError: string | null;
  onOpenCard: (rowId: string, handoff: ScanHandoff | null) => void;
  onLink: (rowId: string) => void;
  onScanAgain: () => void;
  onManual: () => void;
}

const TAG_STATUS: Record<ScanResultKind, StatusTagStatus> = {
  in_basket: "checked",
  analog: "variant",
  not_found: "warning",
};

/**
 * Результат скана (макеты ScanResult, ScanAnalog, ScanNotFound): шторка снизу с тегом итога,
 * штрихкодом и действиями. Код из корзины и известный аналог открывают карточку SKU; неизвестный
 * код можно привязать как аналог к SKU задания. Строки нет в задании — считаем код неизвестным.
 */
export function ScanResultSheet(props: ScanResultSheetProps) {
  const { open, result, rows, linking, linkError, onOpenCard, onLink, onScanAgain, onManual } =
    props;
  const { t } = useTranslation();
  // Выбор строки относится к своему штрихкоду: новый скан начинает выбор заново.
  const [pick, setPick] = useState<{ ean: string; rowId: string } | null>(null);
  const unitLabel = (unit: PackUnit) => t(`app.pack_units.${unit}`);

  const row = result?.row_id ? rows.find((item) => item.id === result.row_id) : undefined;
  const kind: ScanResultKind = result && row ? result.result : "not_found";
  const ean = result?.ean ?? "";
  const picked = pick?.ean === ean ? pick.rowId : null;
  const barcode: ScanDetail = { label: t("app.scan.result.barcode"), value: formatEan(ean) };
  const sap = row ? t("app.sku.sap", { code: row.sku.code }) : "";
  const analog = result?.result === "analog" ? result.analog : null;

  const title =
    kind === "in_basket"
      ? (row?.sku.name ?? "")
      : kind === "analog"
        ? (analogTitle(analog, unitLabel) ?? t("app.scan.result.analog_untitled"))
        : t("app.scan.result.unknown");
  const details: ScanDetail[] =
    kind === "in_basket"
      ? [{ label: t("app.scan.result.sku"), value: sap }, barcode]
      : kind === "analog"
        ? [
            { label: t("app.scan.result.linked_to"), value: `${row?.sku.name ?? ""} · ${sap}` },
            barcode,
          ]
        : [barcode];

  const primary =
    kind === "not_found" ? (
      <Button
        className="flex-1 px-3"
        disabled={picked === null}
        loading={linking}
        onClick={() => {
          if (picked) onLink(picked);
        }}
      >
        {t("app.scan.result.link")}
      </Button>
    ) : (
      <Button
        className="flex-1 px-3"
        onClick={() => {
          if (row) onOpenCard(row.id, kind === "analog" ? { ean, analog } : null);
        }}
      >
        {t("app.scan.result.open")}
      </Button>
    );

  return (
    <ResponsiveDialog
      open={open && result !== null}
      onOpenChange={(open) => {
        if (!open) onScanAgain();
      }}
      title={title}
      closeLabel={t("app.auth.close")}
      footer={
        <div className="flex w-full gap-2">
          <Button
            variant="secondary"
            className="flex-1 px-3"
            onClick={kind === "not_found" ? onManual : onScanAgain}
          >
            {kind === "not_found" ? t("app.scan.result.manual") : t("app.scan.result.again")}
          </Button>
          {primary}
        </div>
      }
    >
      <div data-slot="scan-result" data-result={kind} className="flex flex-col gap-3">
        <span>
          <StatusTag status={TAG_STATUS[kind]}>{t(`app.scan.result.${kind}`)}</StatusTag>
        </span>
        <ScanDetails items={details} />
        {kind === "not_found" ? (
          <AnalogRowPicker
            key={ean}
            rows={rows}
            value={picked}
            onValueChange={(rowId) => setPick({ ean, rowId })}
          />
        ) : null}
        {linkError ? <Banner variant="error">{linkError}</Banner> : null}
      </div>
    </ResponsiveDialog>
  );
}
