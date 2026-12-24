import { Injectable } from '@nestjs/common';
import type { RegionScope } from '../../../access/region-scope';
import { OperatorActivityService } from '../../common/operator-activity.service';
import { rankOperators } from '../../domain/operator-activity';
import { emptyUnless } from '../../domain/empty-reason';
import { WidgetEmptyReason, WidgetType } from '../../widget.enums';
import type {
  OperatorRatingQuery,
  OperatorRatingWidgetData,
} from './operator-rating.dto';

/** «Рейтинг операторов» (BE-7.04): строки, маркеты, скорость, качество за волну. */
@Injectable()
export class OperatorRatingWidget {
  constructor(private readonly operators: OperatorActivityService) {}

  async load(
    query: OperatorRatingQuery,
    scope: RegionScope,
  ): Promise<OperatorRatingWidgetData> {
    const { selected, activity } = await this.operators.activity(query, scope);
    return {
      type: WidgetType.OperatorRating,
      empty_reason: emptyUnless(
        activity.length > 0,
        selected.waves,
        WidgetEmptyReason.NoVisits,
      ),
      wave: selected.wave,
      sort: query.sort,
      operators: rankOperators(activity, query.sort, query.limit).map(
        (item) => ({
          operator: {
            id: item.operator.id,
            full_name: item.operator.fullName,
          },
          rows: item.rows,
          stores: item.stores,
          visits: item.visits,
          average_visit_minutes: item.averageVisitMinutes,
          warning_percent: item.warningPercent,
          error_percent: item.errorPercent,
        }),
      ),
    };
  }
}
