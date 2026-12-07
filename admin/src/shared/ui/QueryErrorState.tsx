import { appIcons, Banner, Button, EmptyState } from "@pm/ui";
import { isApiError } from "@pm/api-client";
import { useTranslation } from "react-i18next";
import { describeError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";

const HTTP_FORBIDDEN = 403;

interface QueryErrorStateProps {
  error: unknown;
  onRetry: () => void;
  /** `banner` — плашка внутри блока; `block` — пустое состояние на всю область списка. */
  variant?: "banner" | "block";
}

/**
 * Ошибка загрузки (States): сообщение сервера на языке интерфейса и «Повторить».
 * Для 403 повтор не предлагаем — права от этого не появятся.
 */
export function QueryErrorState({ error, onRetry, variant = "banner" }: QueryErrorStateProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const forbidden = isApiError(error) && error.status === HTTP_FORBIDDEN;
  const message = describeError(error, locale);
  const retry = forbidden ? null : (
    <Button variant="secondary" onClick={onRetry}>
      {t("session.retry")}
    </Button>
  );

  if (variant === "block") {
    return (
      <EmptyState
        tone={forbidden ? "neutral" : "error"}
        icon={forbidden ? appIcons.lock : appIcons.error}
        title={forbidden ? t("no_access.title") : t("states.load_error_title")}
        description={message}
        actions={retry}
      />
    );
  }
  return (
    <Banner variant="error" title={t("states.load_error_title")} action={retry}>
      <span>{message}</span>
    </Banner>
  );
}
