import { EmptyState } from "@pm/ui";
import type { ParseKeys } from "i18next";
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageTitle } from "@/shared/ui";

interface SectionPlaceholderProps {
  /** Ключ словаря с названием раздела. */
  titleKey: ParseKeys;
  icon?: LucideIcon;
}

/** Заглушка раздела до реализации: заголовок из словаря и пустое состояние кита. */
export function SectionPlaceholder({ titleKey, icon }: SectionPlaceholderProps) {
  const { t } = useTranslation();
  return (
    <section className="flex flex-col gap-4">
      <PageTitle>{t(titleKey)}</PageTitle>
      <div className="rounded-card bg-surface-1">
        <EmptyState
          icon={icon}
          title={t("placeholder.title")}
          description={t("placeholder.description")}
        />
      </div>
    </section>
  );
}
