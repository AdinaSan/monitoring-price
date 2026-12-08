import { useRef } from "react";
import { Navigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { Banner, Button } from "@pm/ui";
import { paths } from "@/app/routes";
import { useTaskRows } from "@/entities/sku";
import { useLockGuard } from "@/features/lock-guard";
import {
  ManualEanForm,
  ScanResultSheet,
  TorchButton,
  Viewfinder,
  useBarcodeCamera,
} from "@/features/scan-barcode";
import { useScannerFlow } from "../model/use-scanner-flow";
import { ScannerHeader } from "./scanner-header";

/**
 * Сканер штрихкода (этап 2; макеты Scanner, ScanResult, ScanAnalog, ScanNotFound; WA-7.01/7.02):
 * камера с рамкой, ручной ввод EAN и шторка с результатом. Камера выключается, пока открыта шторка.
 */
export function ScannerPage() {
  const { t } = useTranslation();
  const { taskId = "" } = useParams();
  const rows = useTaskRows(taskId);
  const guard = useLockGuard(rows.data?.task);
  const flow = useScannerFlow(taskId);
  const manualInput = useRef<HTMLInputElement>(null);
  const camera = useBarcodeCamera({
    active: !flow.sheetOpen,
    onDetected: (ean) => {
      if (!flow.searching) flow.find(ean);
    },
  });

  if (guard.lost) return <Navigate to={paths.lockLost(taskId)} replace />;

  const { notice } = flow;
  const offline = !flow.online || notice?.kind === "offline";
  const offlineEan = notice?.kind === "offline" ? notice.ean : null;

  return (
    <main data-slot="scanner" className="flex min-h-dvh flex-col bg-ink pb-safe text-on-ink">
      <ScannerHeader
        onClose={flow.close}
        torch={
          camera.torch.supported ? (
            <TorchButton on={camera.torch.on} onToggle={camera.torch.toggle} />
          ) : null
        }
      />
      <Viewfinder
        videoRef={camera.videoRef}
        status={camera.status}
        onRetry={camera.retry}
        className="mx-3 flex-1"
      />
      <section className="m-3 flex flex-col gap-3 rounded-modal bg-surface-1 p-4 text-ink">
        {offline ? (
          <Banner
            variant="offline"
            title={t("app.scan.offline_title")}
            action={
              <Button variant="link" onClick={() => flow.searchInList(offlineEan)}>
                {t("app.scan.search_in_list")}
              </Button>
            }
          >
            {t("app.scan.offline_text")}
          </Banner>
        ) : null}
        {notice?.kind === "error" ? <Banner variant="error">{notice.text}</Banner> : null}
        <ManualEanForm
          onSubmit={flow.find}
          busy={flow.searching}
          serverError={flow.eanError}
          inputRef={manualInput}
        />
      </section>
      <ScanResultSheet
        open={flow.sheetOpen}
        result={flow.result}
        rows={rows.data?.rows ?? []}
        linking={flow.linking}
        linkError={flow.linkError}
        onOpenCard={flow.openCard}
        onLink={flow.link}
        onScanAgain={flow.scanAgain}
        onManual={() => {
          flow.scanAgain();
          manualInput.current?.focus();
        }}
      />
    </main>
  );
}
