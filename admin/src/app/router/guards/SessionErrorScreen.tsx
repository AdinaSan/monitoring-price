import { appIcons, Button, EmptyState } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { describeError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

/** Не удалось проверить сессию (нет сети, 5xx): не выкидываем на вход, предлагаем повторить. */
export function SessionErrorScreen({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return (
    <div className="grid min-h-dvh place-items-center bg-bg-page p-4 text-ink">
      <div className="w-full max-w-modal rounded-card bg-surface-1">
        <EmptyState
          icon={appIcons.offline}
          tone="warning"
          title={t("session.error_title")}
          description={describeError(error, locale)}
          actions={
            <Button shape="pill" size="lg" onClick={onRetry}>
              {t("session.retry")}
            </Button>
          }
        />
      </div>
    </div>
  );
}
