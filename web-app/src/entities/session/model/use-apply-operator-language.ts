import { useEffect, useState } from "react";
import type { AppOperator } from "@/shared/api/app";
import { changeLocale, resolveInitialLocale } from "@/shared/i18n";
import { useLocale } from "@/shared/i18n/use-locale";
import { getTelegramLanguageCode } from "@/shared/lib/telegram";
import { useSessionManager } from "./session-manager-context";

/**
 * Применяет язык профиля к интерфейсу (источник №1 в `resolveInitialLocale`).
 * Если в профиле языка нет, один раз отправляет выбранный по умолчанию язык на сервер.
 * Возвращает `true`, когда язык применён и можно показывать экраны без «мигания» языков.
 */
export function useApplyOperatorLanguage(operator: AppOperator): boolean {
  const manager = useSessionManager();
  const current = useLocale();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function apply(): Promise<void> {
      const locale = await resolveInitialLocale({
        telegramLanguageCode: getTelegramLanguageCode(),
        profileLocale: operator.language,
      });
      if (locale !== current) await changeLocale(locale);
      if (cancelled) return;
      setReady(true);
      if (operator.language === null) {
        // Тихо: при неудаче язык так и останется пустым в профиле, и вход повторит попытку.
        void manager.saveLanguageOnce(locale).catch(() => undefined);
      }
    }
    void apply();
    return () => {
      cancelled = true;
    };
    // `current` намеренно вне зависимостей: после ручной смены языка профиль не должен перекрывать выбор.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manager, operator]);

  return ready;
}
