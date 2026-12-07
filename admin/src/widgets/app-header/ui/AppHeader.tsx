import { Logo } from "@pm/ui";
import { Link } from "react-router";
import { LanguageSwitch } from "@/features/switch-language";
import { ROUTES } from "@/shared/config/routes";
import { AccountMenu } from "./AccountMenu";
import { LiveIndicator } from "./LiveIndicator";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";
import { RegionSelect } from "./RegionSelect";

/**
 * Шапка админки (AdminHeader): логотип, разделы по правам, регион, язык, аккаунт.
 * С `lg` — полная полоса; уже — логотип и кнопка меню, всё остальное в шторке.
 */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 flex h-header items-center gap-4 border-b border-border bg-surface-1 px-4 md:px-6 lg:gap-8 lg:px-12">
      <Link
        to={ROUTES.dashboard}
        aria-label="Korzinka"
        className="flex items-center focus-visible:focus-ring"
      >
        <Logo alt="Korzinka" />
      </Link>
      <div className="hidden self-stretch lg:flex">
        <NavLinks layout="bar" />
      </div>
      <div className="ml-auto flex items-center gap-2 lg:hidden">
        <LiveIndicator />
        <MobileMenu />
      </div>
      <div className="ml-auto hidden items-center gap-4 lg:flex">
        <LiveIndicator />
        <RegionSelect />
        <LanguageSwitch />
        <AccountMenu />
      </div>
    </header>
  );
}
