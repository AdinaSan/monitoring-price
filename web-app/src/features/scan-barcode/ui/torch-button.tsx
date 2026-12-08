import { Flashlight, FlashlightOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "@pm/ui";

export interface TorchButtonProps {
  on: boolean;
  onToggle: () => void;
}

/**
 * Фонарик камеры (где трек его умеет: Android). Иконок фонарика нет в `appIcons` UI-кита —
 * когда они там появятся, заменить импорт lucide на `appIcons`.
 */
export function TorchButton({ on, onToggle }: TorchButtonProps) {
  const { t } = useTranslation();
  return (
    <IconButton
      icon={on ? FlashlightOff : Flashlight}
      label={on ? t("app.scan.torch_off") : t("app.scan.torch_on")}
      aria-pressed={on}
      onClick={onToggle}
      className="text-on-ink"
    />
  );
}
