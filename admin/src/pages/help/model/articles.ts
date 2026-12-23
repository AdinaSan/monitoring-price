import { appIcons, type LucideIcon } from "@pm/ui";
import type { AdminRole } from "@/shared/api";

/** Статьи раздела «Обучение» в порядке меню. Тексты — `content/<язык>/<slug>.md`. */
export const HELP_SLUGS = [
  "start",
  "scenario",
  "superadmin",
  "manager",
  "approver",
  "operator",
  "indexes",
  "statuses",
  "testing",
  "whats-new",
] as const;

export type HelpSlug = (typeof HELP_SLUGS)[number];

export interface HelpArticle {
  slug: HelpSlug;
  icon: LucideIcon;
  /** Роль, для которой статья — основная («Для вашей роли»). */
  role: AdminRole | null;
}

export const HELP_ARTICLES: readonly HelpArticle[] = [
  { slug: "start", icon: appIcons.info, role: null },
  { slug: "scenario", icon: appIcons.refresh, role: null },
  { slug: "superadmin", icon: appIcons.settings, role: "super" },
  { slug: "manager", icon: appIcons.users, role: "manager" },
  { slug: "approver", icon: appIcons.success, role: "approver" },
  { slug: "operator", icon: appIcons.phone, role: null },
  { slug: "indexes", icon: appIcons.dashboard, role: null },
  { slug: "statuses", icon: appIcons.filter, role: null },
  { slug: "testing", icon: appIcons.check, role: null },
  { slug: "whats-new", icon: appIcons.notification, role: null },
];

export const DEFAULT_HELP_SLUG: HelpSlug = "start";

export function isHelpSlug(value: string | undefined): value is HelpSlug {
  return HELP_SLUGS.some((slug) => slug === value);
}

/** Готовый PDF статьи для скачивания и пересылки (собирается скриптом `help:pdf`). */
export function helpPdfUrl(locale: string, slug: HelpSlug): string {
  return `/help/pdf/${locale}/${slug}.pdf`;
}
