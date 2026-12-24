import { useEffect } from "react";
import { useLocale } from "@/shared/i18n";

/** Пауза после открытия экрана: сначала грузятся его собственные данные. */
const HELP_PRELOAD_DELAY_MS = 3_000;

/** «Обучение» (код раздела и первая статья) грузится в фоне, чтобы открываться по клику сразу. */
export function useHelpPreload(): void {
  const { locale } = useLocale();
  useEffect(() => {
    const timer = setTimeout(() => {
      import("@/pages/help")
        .then((help) => help.preloadDefaultArticle(locale))
        // Нет сети — раздел загрузится при открытии, там же покажется ошибка.
        .catch(() => undefined);
    }, HELP_PRELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, [locale]);
}
