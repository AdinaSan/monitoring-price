import { UiProvider } from "@pm/ui";
import type { ReactNode } from "react";
import { useSelectLabels } from "@/shared/i18n";

/** UI-кит с подписями на языке интерфейса (поиск в списках выбора); рендерится внутри I18nextProvider. */
export function UiKitProvider({ children }: { children: ReactNode }) {
  return <UiProvider selectLabels={useSelectLabels()}>{children}</UiProvider>;
}
