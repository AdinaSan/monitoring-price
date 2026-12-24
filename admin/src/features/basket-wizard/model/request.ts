import type { TFunction } from "i18next";
import { datesToRequest, waveDatesErrors } from "@/entities/basket";
import { goodsRequest } from "@/features/basket-goods";
import type { SetupBasketRequest } from "@/shared/api";
import type { Plan } from "./plan";
import type { WizardState } from "./wizard-state";

/** Отмеченные регионы сетей → `places`: одна запись на сеть. */
function placesOf(plan: Plan): SetupBasketRequest["places"] {
  const byChain = new Map<string, string[]>();
  for (const line of plan.lines) {
    if (line.type !== "region") continue;
    byChain.set(line.chainId, [...(byChain.get(line.chainId) ?? []), line.region.id]);
  }
  return [...byChain].map(([chain_id, region_ids]) => ({ chain_id, region_ids }));
}

/**
 * Мастер → запрос создания. `active: false` — черновик: уходит заполненное, сроки — только если даты
 * верные. Черновик без товаров создаётся как корзина «из файла» без файла: другого пустого состава
 * у сервера нет.
 */
export function setupRequest(
  state: WizardState,
  plan: Plan,
  active: boolean,
  t: TFunction,
): SetupBasketRequest {
  const description = state.description.trim();
  const validDates = Object.keys(waveDatesErrors(state.dates, t)).length === 0;
  return {
    name: state.name.trim(),
    kind: state.kind,
    composition: goodsRequest(state.kind, state.goods) ?? { composition: "file" },
    places: placesOf(plan),
    store_ids: plan.lines.flatMap((line) => (line.type === "store" ? [line.store.id] : [])),
    region_stores: plan.anchors.flatMap(({ region, chosen }) =>
      chosen === null ? [] : [{ region_id: region.id, our_store_id: chosen.id }],
    ),
    operator_ids: plan.chosenOperators.map((operator) => operator.id),
    ...(description === "" ? {} : { description }),
    ...(state.ownerId === "" ? {} : { owner_id: state.ownerId }),
    ...(validDates ? { schedule: datesToRequest(state.dates, active) } : {}),
  };
}
