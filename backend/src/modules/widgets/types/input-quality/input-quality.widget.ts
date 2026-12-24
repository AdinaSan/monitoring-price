import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../../access/region-scope';
import { OperatorActivityService } from '../../common/operator-activity.service';
import {
  qualityRanking,
  qualityTotals,
  type QualityTotals,
} from '../../domain/operator-activity';
import { emptyUnless } from '../../domain/empty-reason';
import { WidgetEmptyReason, WidgetType } from '../../widget.enums';
import type {
  InputQualityQuery,
  InputQualityWidgetData,
} from './input-quality.dto';

function qualityDto(quality: QualityTotals) {
  return {
    rows: quality.rows,
    with_warnings: quality.withWarnings,
    returned: quality.returned,
    corrected: quality.corrected,
    errors: quality.errors,
    warning_percent: quality.warningPercent,
    error_percent: quality.errorPercent,
  };
}

/** «Качество ввода» (BE-7.04): возвраты, правки офиса и предупреждения по операторам. */
@Injectable()
export class InputQualityWidget {
  constructor(private readonly operators: OperatorActivityService) {}

  async load(
    query: InputQualityQuery,
    scope: RegionScope,
  ): Promise<InputQualityWidgetData> {
    const { selected, activity } = await this.operators.activity(query, scope);
    return {
      type: WidgetType.InputQuality,
      empty_reason: emptyUnless(
        qualityTotals(activity).rows > 0,
        selected.waves,
        WidgetEmptyReason.NoPrices,
      ),
      wave: selected.wave,
      total: qualityDto(qualityTotals(activity)),
      operators: qualityRanking(activity, query.limit).map((item) => ({
        operator: { id: item.operator.id, full_name: item.operator.fullName },
        ...qualityDto(item),
      })),
    };
  }
}
