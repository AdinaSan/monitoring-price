import { Logo } from "@pm/ui";
import { Link } from "react-router";
import { LanguageSwitch } from "@/features/switch-language";
import { ROUTES } from "@/shared/config/routes";
import { AccountMenu } from "./AccountMenu";
import { HelpButton } from "./HelpButton";
import { LiveIndicator } from "./LiveIndicator";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";
import { RegionSelect } from "./RegionSelect";

/**
 * Шапка админки (AdminHeader): логотип, разделы по правам, регион, язык, аккаунт.
 * С `xl` — полная полоса (на 1024–1279 px разделы, регион, язык и аккаунт в одну строку не помещаются);
 * уже — логотип и кнопка меню, всё остальное в шторке.
 */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 flex h-header print:hidden items-center gap-4 border-b border-border bg-surface-1 px-4 md:px-6 lg:px-12 xl:gap-6 2xl:gap-8">
      <Link
        to={ROUTES.dashboard}
        aria-label="Korzinka"
        className="flex shrink-0 items-center focus-visible:focus-ring"
      >
        <Logo alt="Korzinka" />
      </Link>
      <div className="hidden self-stretch xl:flex">
        <NavLinks layout="bar" />
      </div>
      <div className="ml-auto flex items-center gap-2 xl:hidden">
        <LiveIndicator />
        <HelpButton />
        <MobileMenu />
      </div>
      <div className="ml-auto hidden shrink-0 items-center gap-3 xl:flex 2xl:gap-4">
        <LiveIndicator />
        <RegionSelect />
        <LanguageSwitch />
        <HelpButton />
        <AccountMenu />
      </div>
    </header>
  );
}
