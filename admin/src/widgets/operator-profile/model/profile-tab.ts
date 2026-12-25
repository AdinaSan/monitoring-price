import { useSearchParams } from "react-router";

/** Вкладки профиля оператора: по одной теме на экран вместо длинной страницы. */
export const PROFILE_TABS = ["markets", "stats", "access"] as const;
export type ProfileTab = (typeof PROFILE_TABS)[number];

const TAB_PARAM = "tab";
const DEFAULT_TAB: ProfileTab = "markets";

function isTab(value: string | null): value is ProfileTab {
  return PROFILE_TABS.some((tab) => tab === value);
}

/** Открытая вкладка живёт в адресе (`?tab=stats`): ссылку можно переслать, «назад» возвращает на неё же. */
export function useProfileTab(): [ProfileTab, (tab: string) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get(TAB_PARAM);
  const setTab = (tab: string) => {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (isTab(tab) && tab !== DEFAULT_TAB) next.set(TAB_PARAM, tab);
        else next.delete(TAB_PARAM);
        return next;
      },
      { replace: true },
    );
  };
  return [isTab(raw) ? raw : DEFAULT_TAB, setTab];
}
