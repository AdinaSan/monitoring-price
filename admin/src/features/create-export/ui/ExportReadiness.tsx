import { formatNumber } from "@pm/i18n";
import { Banner, Button } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { ExportPreview } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { isEmptyExport, type ExportReadinessState } from "../model/readiness";

interface ExportReadinessProps {
  /** На этот текст ссылается `aria-describedby` кнопки. */
  id: string;
  state: ExportReadinessState;
  preview: ExportPreview;
  waveId: string;
}

/** Строка под выбором маркетов: «утверждено N из M» или почему файл был бы пустым и что сделать. */
export function ExportReadiness({ id, state, preview, waveId }: ExportReadinessProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const text = t(`export_screen.${state}`, {
    approved: formatNumber(preview.markets_approved, locale),
    filled: formatNumber(preview.markets_with_prices, locale),
    total: formatNumber(preview.markets_total, locale),
  });
  if (!isEmptyExport(state)) {
    return (
      <p id={id} className="text-body text-text-secondary">
        {text}
      </p>
    );
  }
  return (
    <Banner variant="warning">
      <p id={id}>{text}</p>
      {state === "empty_approved" ? (
        <Button asChild variant="link" className="self-start">
          <Link to={reviewPath(waveId)}>{t("export_screen.open_review")}</Link>
        </Button>
      ) : null}
    </Banner>
  );
}
