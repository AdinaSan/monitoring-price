import { formatNumber } from "@pm/i18n";
import { Banner, Button, Card, CardTitle } from "@pm/ui";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { ExportPreview } from "@/shared/api";
import { reviewPath } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import type { ExportScope } from "../model/export-schema";
import { isEmptyExport, marketsInFile, readinessOf } from "../model/readiness";

interface ExportResultProps {
  /** Сборов ещё не было: выбирать нечего. */
  noWaves: boolean;
  preview: ExportPreview | undefined;
  scope: ExportScope;
  waveId: string;
  pending: boolean;
  error: string | null;
  onTakeDraft: () => void;
}

/** «Итог»: сколько маркетов попадёт в файл и главная кнопка; файл был бы пустым — почему и что сделать. */
export function ExportResult({
  noWaves,
  preview,
  scope,
  waveId,
  pending,
  error,
  onTakeDraft,
}: ExportResultProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const reasonId = useId();
  const state = noWaves ? "empty_waves" : preview ? readinessOf(preview, scope) : null;
  const empty = state !== null && isEmptyExport(state);
  return (
    <Card aria-label={t("export_screen.result")} className="gap-4 md:p-5">
      <CardTitle>{t("export_screen.result")}</CardTitle>
      {preview && state && !empty ? (
        <div className="flex flex-col gap-1">
          <p className="text-section-title tnum">
            {t("export_screen.result_count", {
              ready: formatNumber(marketsInFile(preview, scope), locale),
              total: formatNumber(preview.markets_total, locale),
            })}
          </p>
          <p id={reasonId} className="text-body text-text-secondary">
            {t(`export_screen.${state}`)}
          </p>
        </div>
      ) : null}
      {state && empty ? (
        <Banner variant="warning">
          <p id={reasonId}>{t(`export_screen.${state}`)}</p>
          {state === "empty_approved" ? (
            <div className="flex flex-col items-start">
              {preview && preview.markets_with_prices > 0 ? (
                <Button variant="link" className="text-current" onClick={onTakeDraft}>
                  {t("export_screen.take_draft")}
                </Button>
              ) : null}
              <Button asChild variant="link" className="text-current">
                <Link to={reviewPath(waveId)}>{t("export_screen.open_review")}</Link>
              </Button>
            </div>
          ) : null}
        </Banner>
      ) : null}
      {error ? <Banner variant="error">{error}</Banner> : null}
      <Button
        type="submit"
        block
        disabled={empty}
        loading={pending}
        aria-describedby={state ? reasonId : undefined}
      >
        {t("export_screen.generate")}
      </Button>
    </Card>
  );
}
