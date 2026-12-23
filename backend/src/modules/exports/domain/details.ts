import { competitorPrice } from '../../pi/domain/competitor-price';
import type { PiSourceRow } from '../../pi/domain/pi-source-row';
import type { ExportCompetitor, ExportDetail } from './export-data';
import { AVAILABILITY_LABELS, ROW_STATUS_LABELS } from './sheet-texts';

/** Маркет, промо, аналог и комментарий по строке сбора — для листа «Детали» (Q-24). */
export interface DetailNote {
  store: string;
  promo: string | null;
  promoUntil: string | null;
  analog: string | null;
  bazaarRange: string | null;
  comment: string | null;
}

const UNIT = 1;

/** Каждая строка сбора (в том числе резервного магазина) с деталями и отклонением от нашей цены. */
export function detailsOf(
  input: {
    sources: readonly PiSourceRow[];
    skus: readonly { skuId: string; code: string; name: string }[];
    detailNotes: ReadonlyMap<string, DetailNote>;
  },
  competitors: readonly ExportCompetitor[],
): ExportDetail[] {
  const titles = new Map(competitors.map((item) => [item.key, item.title]));
  const skus = new Map(input.skus.map((sku) => [sku.skuId, sku]));
  return input.sources.map((source) => {
    const note = input.detailNotes.get(source.rowId);
    const comparison = competitorPrice(source);
    const our = source.ourPrice;
    return {
      competitor:
        titles.get(`${source.chainId}|${source.regionId}`) ?? source.chainId,
      store: note?.store ?? '',
      skuCode: skus.get(source.skuId)?.code ?? source.skuId,
      skuName: skus.get(source.skuId)?.name ?? '',
      availability: AVAILABILITY_LABELS[source.availability ?? 'none'],
      shelfPrice: source.shelfPrice,
      regularPrice: source.regularPrice,
      cardPrice: source.cardPrice,
      promo: note?.promo ?? null,
      promoUntil: note?.promoUntil ?? null,
      analog: note?.analog ?? null,
      pricePerOurPack: comparison.perOurPack,
      bazaarRange: note?.bazaarRange ?? null,
      comparisonPrice: comparison.price,
      ourPrice: our,
      deviation:
        comparison.price !== null && our !== null && our > 0
          ? comparison.price / our - UNIT
          : null,
      comment: note?.comment ?? null,
      status: ROW_STATUS_LABELS[source.rowStatus],
    };
  });
}
