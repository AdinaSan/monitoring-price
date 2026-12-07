import { Toaster as Sonner, type ToasterProps as SonnerProps } from "sonner";
import { appIcons } from "../icons/app-icons";
import { Icon } from "../icons/icon";
import { useIsMobile } from "../hooks/use-is-mobile";

export type ToasterProps = Omit<SonnerProps, "theme" | "toastOptions" | "icons">;

/**
 * Уведомления (sonner): чёрная плашка `ink` с белым текстом, иконка дублирует смысл.
 * На мобильном — снизу по центру над safe-area, на десктопе — снизу справа.
 * Вызов: `toast.success(t("saved"))` — `toast` реэкспортируется из пакета.
 */
export function Toaster({ position, ...props }: ToasterProps) {
  const isMobile = useIsMobile();
  return (
    <Sonner
      theme="light"
      position={position ?? (isMobile ? "bottom-center" : "bottom-right")}
      mobileOffset={{ bottom: "max(var(--space-4), env(safe-area-inset-bottom))" }}
      icons={{
        success: <Icon icon={appIcons.success} />,
        error: <Icon icon={appIcons.error} />,
        warning: <Icon icon={appIcons.warning} />,
        info: <Icon icon={appIcons.info} />,
        loading: <Icon icon={appIcons.loading} className="animate-spin" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-full items-start gap-3 rounded-card bg-ink px-4 py-3 text-body text-on-ink",
          title: "text-body-strong",
          description: "text-body text-on-ink",
          actionButton:
            "ml-auto shrink-0 text-body-strong underline underline-offset-3 min-h-control-sm",
          cancelButton: "shrink-0 text-body text-on-ink min-h-control-sm",
          closeButton: "text-on-ink",
          icon: "mt-0.5 shrink-0",
        },
      }}
      {...props}
    />
  );
}
