import { useTranslation } from "react-i18next";
import { BasketLink } from "@/entities/link";

export interface ExportBasketProps {
  basket: { id: string; name: string } | null;
}

/** «Корзина: KVI» под параметрами выгрузки — ссылка на страницу корзины. */
export function ExportBasket({ basket }: ExportBasketProps) {
  const { t } = useTranslation();
  if (!basket) return null;
  return (
    <span className="block text-label text-text-secondary">
      {t("nav.basket")}: <BasketLink basketId={basket.id}>{basket.name}</BasketLink>
    </span>
  );
}
