import { Card, Logo } from "@pm/ui";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import { firstAllowedRoute } from "@/entities/session";
import { LoginDenied, LoginForm } from "@/features/login";
import { LanguageSwitch } from "@/features/switch-language";
import type { AccessDeniedDetails, Me } from "@/shared/api";
import { ROUTES } from "@/shared/config/routes";
import { useLocale } from "@/shared/i18n";
import { NEXT_PARAM, parseNextPath } from "@/shared/lib/next-path";

interface DeniedState {
  details: AccessDeniedDetails;
  login: string;
}

/** Экран входа (Login / LoginError / LoginDenied): форма, а после отказа в доступе — контакт суперадмина. */
export function LoginPage() {
  const { t } = useTranslation();
  const { setLocale } = useLocale();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [denied, setDenied] = useState<DeniedState | null>(null);

  const handleSuccess = (me: Me): void => {
    setLocale(me.language);
    const target = parseNextPath(params.get(NEXT_PARAM)) ?? firstAllowedRoute(me) ?? ROUTES.profile;
    void navigate(target, { replace: true });
  };

  return (
    <div className="flex min-h-dvh flex-col items-center bg-bg-page px-4 pt-6 pb-12 text-ink">
      <LanguageSwitch className="self-end" />
      <Logo alt="Korzinka" className="mt-10 mb-8 h-10 md:mt-14" />
      <Card className="w-full max-w-modal gap-4 md:p-8">
        {denied ? (
          <LoginDenied
            details={denied.details}
            login={denied.login}
            onAnotherAccount={() => setDenied(null)}
          />
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <h1 className="text-kpi font-bold">{t("sections.login")}</h1>
              <p className="text-body text-text-secondary">{t("login.subtitle")}</p>
            </div>
            <LoginForm
              onSuccess={handleSuccess}
              onDenied={(details, login) => setDenied({ details, login })}
            />
          </>
        )}
      </Card>
    </div>
  );
}
