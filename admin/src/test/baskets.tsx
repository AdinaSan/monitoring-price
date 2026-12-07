import type { ReactNode } from "react";
import { useBasket } from "@/entities/basket";
import type { Basket } from "@/shared/api";

/** Загружает корзину через API и отдаёт её экрану: так экраны корзины получают настоящий `Basket`, как на странице. */
export function WithBasket({
  id,
  children,
}: {
  id: string;
  children: (basket: Basket) => ReactNode;
}) {
  const basket = useBasket(id);
  return basket.data ? children(basket.data) : null;
}
