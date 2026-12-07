import { useMemo, useState } from "react";
import { LangSwitch, Logo, type AppLocale } from "../../src";
import { LocaleContext } from "./locale-context";
import { ButtonsSection } from "./sections/buttons-section";
import { DataSection } from "./sections/data-section";
import { FeedbackSection } from "./sections/feedback-section";
import { FormsSection } from "./sections/forms-section";
import { NavigationSection } from "./sections/navigation-section";
import { OverlaysSection } from "./sections/overlays-section";
import { StatusesSection } from "./sections/statuses-section";
import { STRINGS } from "./strings";

const LANGS = [
  { value: "ru", label: "Ru", ariaLabel: "Русский" },
  { value: "uz", label: "Uz", ariaLabel: "Oʻzbekcha" },
  { value: "en", label: "En", ariaLabel: "English" },
] as const satisfies readonly { value: AppLocale; label: string; ariaLabel: string }[];

/** Все компоненты и обёртки кита на одной странице. */
export function Showcase() {
  const [locale, setLocale] = useState<AppLocale>("ru");
  const value = useMemo(() => ({ locale, t: STRINGS[locale] }), [locale]);
  const { t } = value;

  return (
    <LocaleContext value={value}>
      <div lang={locale} className="min-h-dvh bg-bg-page">
        <header className="sticky top-0 z-40 flex min-h-header items-center gap-4 border-b border-border bg-surface-1 px-4 md:px-12">
          <Logo alt="Korzinka" />
          <span className="mr-auto hidden text-body text-text-secondary sm:inline">{t.kit}</span>
          <LangSwitch
            aria-label={t.language}
            options={LANGS}
            value={locale}
            onValueChange={setLocale}
          />
        </header>
        <main className="mx-auto flex max-w-screen-2xl flex-col gap-8 px-4 py-6 md:px-12 md:py-8">
          <OverlaysSection />
          <ButtonsSection />
          <FormsSection />
          <StatusesSection />
          <DataSection />
          <FeedbackSection />
          <NavigationSection />
        </main>
      </div>
    </LocaleContext>
  );
}
