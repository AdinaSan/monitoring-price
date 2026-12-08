import { WidgetSize, WidgetType } from '../widget.enums';
import { DEFAULT_LAYOUTS } from './default-layouts';
import { LayoutWidgetSchema } from './dto/dashboard-layout.dto';
import { layoutWidgetIssues } from './widget-layout-rules';

const SKU_ID = '0194a1b2-7c3d-7e8f-9a0b-1c2d3e4f5e40';

describe('dashboard layout rules (BE-7.04)', () => {
  it('accepts a widget with its own filters and an allowed size', () => {
    expect(
      layoutWidgetIssues({
        type: WidgetType.SkuPriceHistory,
        size: WidgetSize.Full,
        filters: { sku_id: SKU_ID, weeks: 8 },
      }),
    ).toEqual([]);
  });

  it('reports a forbidden size, a foreign filter, a missing SKU and a half week', () => {
    expect(
      layoutWidgetIssues({
        type: WidgetType.CompetitorPromos,
        size: WidgetSize.Narrow,
        filters: { compare: undefined, iso_year: 2026, category_id: SKU_ID },
      }).map((issue) => issue.path.join('.')),
    ).toEqual([
      'size',
      'filters.category_id',
      'filters.iso_year',
      'filters.sku_id',
      'filters.number',
    ]);
  });

  it('rejects a wave together with a week', () => {
    expect(
      layoutWidgetIssues({
        type: WidgetType.WaveCoverage,
        size: WidgetSize.Narrow,
        filters: { wave_id: SKU_ID, iso_year: 2026, number: 51 },
      }).map((issue) => issue.message),
    ).toEqual(['wave_id excludes iso_year and number']);
  });

  it('keeps every default layout valid', () => {
    for (const widgets of Object.values(DEFAULT_LAYOUTS)) {
      for (const widget of widgets) {
        expect(LayoutWidgetSchema.safeParse(widget).success).toBe(true);
      }
    }
  });
});
