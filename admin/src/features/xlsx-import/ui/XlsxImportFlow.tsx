import { Banner, Spinner } from "@pm/ui";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { describeError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import type { UploadFields } from "../api/import-adapter";
import { useUploadImport } from "../api/use-import";
import { classifyImportError, isFileReason } from "../model/import-failure";
import { MAX_IMPORT_FILE_MB } from "../model/file-check";
import { today } from "../model/iso-date";
import type { ImportKind, ImportView } from "../model/import-view";
import { BasketUploadFields } from "./BasketUploadFields";
import { HistoryUploadFields } from "./HistoryUploadFields";
import { ImportAppliedStep } from "./ImportAppliedStep";
import { ImportDropZone } from "./ImportDropZone";
import { ImportFileGuide } from "./ImportFileGuide";
import { ImportReportStep } from "./ImportReportStep";
import { PricingUploadFields } from "./PricingUploadFields";
import { ImportSteps, type ImportStep } from "./ImportSteps";

type Phase =
  | { step: "file" }
  | { step: "uploading"; fileName: string }
  | { step: "report"; importId: string }
  | { step: "applied"; view: ImportView };

/** Файл не отправляется: у прошлой волны — без корзины и региона, у «Цен и продаж» — с половиной периода. */
function fieldsReady(kind: ImportKind, fields: UploadFields): boolean {
  if (kind.type === "pricing") return !fields.salesPeriodFrom || Boolean(fields.salesPeriodTo);
  return kind.type !== "history" || Boolean(fields.basketId && fields.regionId);
}

const STEP_OF: Record<Phase["step"], ImportStep> = {
  file: "file",
  uploading: "check",
  report: "preview",
  applied: "preview",
};

/**
 * Загрузка xlsx в три шага (SettingsUpload): файл → проверка → предпросмотр с отчётом и применением.
 * Один поток на справочник SKU, версию корзины, прошлую волну и «Цены и продажи»; различается только `kind`.
 * На первом шаге — «Какой файл нужен»: колонки и шаблон xlsx своего вида.
 */
export function XlsxImportFlow({ kind }: { kind: ImportKind }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [phase, setPhase] = useState<Phase>({ step: "file" });
  const [fields, setFields] = useState<UploadFields>({ validFrom: today() });
  const [failure, setFailure] = useState<string | null>(null);
  const upload = useUploadImport(kind);

  const restart = useCallback(() => {
    setFailure(null);
    setPhase({ step: "file" });
  }, []);
  const applied = useCallback((view: ImportView) => setPhase({ step: "applied", view }), []);

  const onFile = (file: File) => {
    setFailure(null);
    setPhase({ step: "uploading", fileName: file.name });
    upload.mutate(
      { file, fields },
      {
        onSuccess: (view) => setPhase({ step: "report", importId: view.id }),
        onError: (error) => {
          const found = classifyImportError(error);
          if (found.kind === "too_large") {
            setFailure(t("xlsx_import.file_too_large", { mb: MAX_IMPORT_FILE_MB }));
          } else if (found.kind === "file" && isFileReason(found.reason)) {
            setFailure(t(`xlsx_import.reason_${found.reason}`));
          } else {
            setFailure(describeError(error, locale));
          }
          setPhase({ step: "file" });
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <ImportSteps current={STEP_OF[phase.step]} />
      {phase.step === "file" ? (
        <div className="flex flex-col gap-5">
          {kind.type === "basket" ? (
            <BasketUploadFields value={fields} onChange={setFields} />
          ) : null}
          {kind.type === "history" ? (
            <HistoryUploadFields value={fields} onChange={setFields} />
          ) : null}
          {kind.type === "pricing" ? (
            <PricingUploadFields value={fields} onChange={setFields} />
          ) : null}
          <ImportFileGuide type={kind.type} />
          <ImportDropZone onFile={onFile} error={failure} disabled={!fieldsReady(kind, fields)} />
        </div>
      ) : null}
      {phase.step === "uploading" ? (
        <div role="status" className="flex flex-col gap-3 rounded-card bg-surface-1 p-6">
          <p className="flex items-center gap-3 text-body-strong">
            <Spinner />
            {t("xlsx_import.uploading", { name: phase.fileName })}
          </p>
          <p className="text-label text-text-secondary">{t("xlsx_import.uploading_text")}</p>
        </div>
      ) : null}
      {phase.step === "report" ? (
        <ImportReportStep
          kind={kind}
          importId={phase.importId}
          onApplied={applied}
          onRestart={restart}
        />
      ) : null}
      {phase.step === "applied" ? (
        <ImportAppliedStep kind={kind} view={phase.view} onAgain={restart} />
      ) : null}
      {failure && phase.step !== "file" ? <Banner variant="error">{failure}</Banner> : null}
    </div>
  );
}
