import { useTranslation } from "react-i18next";
import { EmptyState, appIcons } from "@pm/ui";

export interface StubScreenProps {
  title: string;
}

/** Заглушка экрана, который ещё не реализован: заголовок и пометка «в разработке». */
export function StubScreen({ title }: StubScreenProps) {
  const { t } = useTranslation();
  return (
    <main className="flex min-h-dvh flex-col bg-surface-1">
      <EmptyState
        icon={appIcons.empty}
        title={title}
        description={t("app.screens.stub")}
        className="my-auto"
      />
    </main>
  );
}
