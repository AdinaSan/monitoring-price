import { Banner } from "@pm/ui";
import { useTranslation } from "react-i18next";
import { describeError } from "@/shared/api";
import { useLocale } from "@/shared/i18n";
import type { LoginFailure } from "../model/login-failure";
import { formatCountdown } from "../model/use-countdown";

interface LoginFailureBannerProps {
  failure: Exclude<LoginFailure, { kind: "denied" }>;
  /** Секунд до конца блокировки (для `locked`). */
  secondsLeft: number;
}

/** Плашка над формой: неверный пароль (LoginError), блокировка с обратным отсчётом, сбой сети и сервера. */
export function LoginFailureBanner({ failure, secondsLeft }: LoginFailureBannerProps) {
  const { t } = useTranslation();
  const { locale } = useLocale();

  switch (failure.kind) {
    case "invalid":
      return (
        <Banner variant="error">
          <span>{t("login.invalid_credentials")}</span>
          {failure.attemptsLeft === null ? null : (
            <span className="text-body-strong">
              {t("login.attempts_left", { count: failure.attemptsLeft })}
            </span>
          )}
        </Banner>
      );
    case "locked":
      return (
        <Banner variant="warning" title={t("login.locked_title")}>
          <span>{t("login.locked_text", { time: formatCountdown(secondsLeft) })}</span>
        </Banner>
      );
    case "other":
      return <Banner variant="error">{describeError(failure.error, locale)}</Banner>;
  }
}
