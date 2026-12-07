import { appIcons, Banner, Button, cn, Icon } from "@pm/ui";
import { useRef, useState, type DragEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  checkImportFile,
  MAX_IMPORT_FILE_MB,
  XLSX_EXTENSION,
  XLSX_MIME,
  type FileProblem,
} from "../model/file-check";

interface ImportDropZoneProps {
  /** Принятый файл (прошёл проверку типа и размера). */
  onFile: (file: File) => void;
  disabled?: boolean;
  /** Ошибка предыдущей попытки (ответ сервера), показывается над зоной. */
  error?: string | null;
}

/** Зона загрузки: перетащить файл или выбрать; принимает только .xlsx до 10 МБ. */
export function ImportDropZone({ onFile, disabled = false, error = null }: ImportDropZoneProps) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<FileProblem | null>(null);

  const accept = (file: File | undefined) => {
    if (!file) return;
    const found = checkImportFile(file);
    setProblem(found);
    if (found === null) onFile(file);
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setOver(false);
    if (!disabled) accept(event.dataTransfer.files[0]);
  };

  return (
    <div className="flex flex-col gap-3">
      {problem ? (
        <Banner variant="error" role="alert">
          {t(`xlsx_import.problem_${problem}`, { mb: MAX_IMPORT_FILE_MB })}
        </Banner>
      ) : null}
      {error ? (
        <Banner variant="error" title={t("xlsx_import.file_invalid_title")}>
          {error}
        </Banner>
      ) : null}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center gap-3 rounded-card border border-dashed border-border-strong p-6 text-center md:p-12",
          over ? "bg-surface-2" : "bg-surface-1",
        )}
      >
        <Icon icon={appIcons.upload} size="lg" />
        <p className="text-item text-balance">{t("xlsx_import.drop_title")}</p>
        <p className="text-label text-text-secondary">
          {t("xlsx_import.drop_hint", { mb: MAX_IMPORT_FILE_MB })}
        </p>
        <Button disabled={disabled} onClick={() => input.current?.click()}>
          {t("xlsx_import.drop_choose")}
        </Button>
        <input
          ref={input}
          type="file"
          hidden
          accept={`${XLSX_EXTENSION},${XLSX_MIME}`}
          aria-label={t("xlsx_import.drop_label")}
          data-testid="xlsx-input"
          onChange={(event) => {
            accept(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
