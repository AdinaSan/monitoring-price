import { useMemo } from "react";
import { useCompositionPreview } from "@/entities/basket";
import type { BasketKind, CompositionCounts } from "@/shared/api";
import { useDebouncedValue } from "@/shared/lib/use-debounced-value";
import { goodsRequest, type Goods } from "./goods";

const PREVIEW_DEBOUNCE_MS = 300;

/** Сколько SKU войдёт и чего им не хватает; `undefined` — ещё считается или выбирать нечего. */
export function useGoodsCounts(kind: BasketKind, goods: Goods): CompositionCounts | undefined {
  const source = useMemo(() => goodsRequest(kind, goods), [kind, goods]);
  const settled = useDebouncedValue(source, PREVIEW_DEBOUNCE_MS);
  const preview = useCompositionPreview(settled);
  return source === null || settled !== source || preview.isPlaceholderData
    ? undefined
    : preview.data;
}
