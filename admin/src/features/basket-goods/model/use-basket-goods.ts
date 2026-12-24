import { useQuery } from "@tanstack/react-query";
import { basketKeys } from "@/entities/basket";
import { loadSkusByIds } from "@/entities/catalog";
import { adminApi, type Basket } from "@/shared/api";
import { EMPTY_GOODS, OWN_SET, toChosen, type Goods } from "./goods";

/** Нынешний выбор товаров корзины для правки; архивные SKU в состав не попадают, поэтому не показываются. */
async function loadGoods(basket: Basket): Promise<Goods> {
  if (basket.set_code !== null) return { set: basket.set_code, skus: [] };
  if (basket.composition !== "list") return EMPTY_GOODS;
  const chosen = await adminApi.listBasketChosenSkus(basket.id);
  const ids = chosen.filter((sku) => !sku.archived).map((sku) => sku.id);
  const known = new Map((await loadSkusByIds(ids)).map((sku) => [sku.id, sku]));
  return {
    set: OWN_SET,
    skus: ids.flatMap((id) => {
      const sku = known.get(id);
      return sku ? [toChosen(sku)] : [];
    }),
  };
}

/** Выбор товаров корзины; каждый раз свежий: форма запоминает его при открытии. */
export function useBasketGoods(basket: Basket) {
  return useQuery({
    queryKey: [...basketKeys.chosenSkus(basket.id), "form"],
    queryFn: () => loadGoods(basket),
    gcTime: 0,
    staleTime: Infinity,
  });
}
