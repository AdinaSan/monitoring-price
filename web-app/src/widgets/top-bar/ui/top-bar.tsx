import { OperatorBadge } from "@/entities/session";
import { LanguageSwitcher } from "@/features/language-switch";

/**
 * Верхняя строка экрана (макеты Tasks / Main): слева имя и регион оператора из сессии,
 * справа переключатель языка; высота — зона нажатия.
 */
export function TopBar() {
  return (
    <div data-slot="top-bar" className="flex min-h-tap items-center justify-between gap-3 px-4">
      <OperatorBadge />
      <LanguageSwitcher />
    </div>
  );
}
