import type { WidgetData } from "@/shared/api";
import { BasketCostView } from "./views/BasketCostView";
import { CategoryPricesView } from "./views/CategoryPricesView";
import { CompetitorPromosView } from "./views/CompetitorPromosView";
import { InputQualityView } from "./views/InputQualityView";
import { OperatorRatingView } from "./views/OperatorRatingView";
import { OperatorVisitsView } from "./views/OperatorVisitsView";
import { PromoShareView } from "./views/PromoShareView";
import { RegionComparisonView } from "./views/RegionComparisonView";
import { SkuChainPricesView } from "./views/SkuChainPricesView";
import { SkuPriceHistoryView } from "./views/SkuPriceHistoryView";
import { TopRisersView } from "./views/TopRisersView";
import { WaveCoverageView } from "./views/WaveCoverageView";

/** Рисует данные виджета по дискриминатору `type` ответа: каждому типу — своё представление. */
export function WidgetView({ data }: { data: WidgetData }) {
  switch (data.type) {
    case "sku_price_history":
      return <SkuPriceHistoryView data={data} />;
    case "sku_chain_prices":
      return <SkuChainPricesView data={data} />;
    case "top_risers":
      return <TopRisersView data={data} />;
    case "basket_cost":
      return <BasketCostView data={data} />;
    case "category_prices":
      return <CategoryPricesView data={data} />;
    case "promo_share":
      return <PromoShareView data={data} />;
    case "competitor_promos":
      return <CompetitorPromosView data={data} />;
    case "region_comparison":
      return <RegionComparisonView data={data} />;
    case "wave_coverage":
      return <WaveCoverageView data={data} />;
    case "operator_rating":
      return <OperatorRatingView data={data} />;
    case "operator_visits":
      return <OperatorVisitsView data={data} />;
    case "input_quality":
      return <InputQualityView data={data} />;
  }
}
