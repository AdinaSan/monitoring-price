import type { OfficeRole } from '../../access/permission.enum';
import { UserRole } from '../../../common/enums';
import { WIDGET_CATALOG } from '../catalog/widget-catalog';
import { WidgetSize, WidgetType } from '../widget.enums';
import type { LayoutWidget } from './dto/dashboard-layout.dto';

/** Префикс id виджетов раскладки по умолчанию. */
const DEFAULT_ID_PREFIX = 'default';

const widget = (type: WidgetType, size?: WidgetSize): LayoutWidget => ({
  id: `${DEFAULT_ID_PREFIX}-${type}`,
  type,
  size: size ?? WIDGET_CATALOG[type].defaultSize,
  filters: {},
});

/**
 * Раскладка по умолчанию по роли (BE-7.04): только виджеты без обязательных фильтров.
 * Менеджер — ход сбора и операторы; утверждающий — цены и корзины; суперадмин — обзор всего.
 */
export const DEFAULT_LAYOUTS: Readonly<
  Record<OfficeRole, readonly LayoutWidget[]>
> = {
  [UserRole.Manager]: [
    widget(WidgetType.WaveCoverage),
    widget(WidgetType.InputQuality),
    widget(WidgetType.OperatorRating),
    widget(WidgetType.OperatorVisits),
    widget(WidgetType.TopRisers),
  ],
  [UserRole.Approver]: [
    widget(WidgetType.WaveCoverage),
    widget(WidgetType.TopRisers),
    widget(WidgetType.CategoryPrices),
    widget(WidgetType.PromoShare),
    widget(WidgetType.BasketCost, WidgetSize.Full),
  ],
  [UserRole.Super]: [
    widget(WidgetType.WaveCoverage),
    widget(WidgetType.RegionComparison),
    widget(WidgetType.BasketCost),
    widget(WidgetType.TopRisers),
    widget(WidgetType.PromoShare),
    widget(WidgetType.OperatorRating),
  ],
};
