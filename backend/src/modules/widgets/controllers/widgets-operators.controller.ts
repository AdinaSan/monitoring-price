import { Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { ApiTag } from '../../../common/swagger/api-tags';
import type { AdminPrincipal } from '../../access/admin-principal';
import { CurrentAdmin } from '../../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../../access/decorators/require-permissions.decorator';
import { Permission } from '../../access/permission.enum';
import {
  type InputQualityQuery,
  InputQualityQuerySchema,
  type InputQualityWidgetData,
  InputQualityWidgetSchema,
} from '../types/input-quality/input-quality.dto';
import { InputQualityWidget } from '../types/input-quality/input-quality.widget';
import {
  type OperatorRatingQuery,
  OperatorRatingQuerySchema,
  type OperatorRatingWidgetData,
  OperatorRatingWidgetSchema,
} from '../types/operator-rating/operator-rating.dto';
import { OperatorRatingWidget } from '../types/operator-rating/operator-rating.widget';
import {
  type OperatorVisitsQuery,
  OperatorVisitsQuerySchema,
  type OperatorVisitsWidgetData,
  OperatorVisitsWidgetSchema,
} from '../types/operator-visits/operator-visits.dto';
import { OperatorVisitsWidget } from '../types/operator-visits/operator-visits.widget';
import { WidgetType } from '../widget.enums';
import { WIDGETS_ROUTE } from '../widgets.constants';
import { WIDGETS_DOCS } from '../widgets.docs';

const DATA = 'Данные виджета.';

/** Виджеты раздела «Операторы» (BE-7.04). */
@AdminController(WIDGETS_ROUTE, ApiTag.AdminWidgets)
@RequirePermissions(Permission.DashboardView)
export class WidgetsOperatorsController {
  constructor(
    private readonly operatorRating: OperatorRatingWidget,
    private readonly operatorVisits: OperatorVisitsWidget,
    private readonly inputQuality: InputQualityWidget,
  ) {}

  @Get(WidgetType.OperatorRating)
  @ApiOperation({
    summary: 'Виджет «Рейтинг операторов»',
    description: WIDGETS_DOCS[WidgetType.OperatorRating],
  })
  @ApiOkResponse({
    description: DATA,
    standardSchema: OperatorRatingWidgetSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  operatorRatingData(
    @Query({ schema: OperatorRatingQuerySchema }) query: OperatorRatingQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<OperatorRatingWidgetData> {
    return this.operatorRating.load(query, admin.regionScope);
  }

  @Get(WidgetType.OperatorVisits)
  @ApiOperation({
    summary: 'Виджет «Где собирали»',
    description: WIDGETS_DOCS[WidgetType.OperatorVisits],
  })
  @ApiOkResponse({
    description: DATA,
    standardSchema: OperatorVisitsWidgetSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  operatorVisitsData(
    @Query({ schema: OperatorVisitsQuerySchema }) query: OperatorVisitsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<OperatorVisitsWidgetData> {
    return this.operatorVisits.load(query, admin.regionScope);
  }

  @Get(WidgetType.InputQuality)
  @ApiOperation({
    summary: 'Виджет «Качество ввода»',
    description: WIDGETS_DOCS[WidgetType.InputQuality],
  })
  @ApiOkResponse({
    description: DATA,
    standardSchema: InputQualityWidgetSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  inputQualityData(
    @Query({ schema: InputQualityQuerySchema }) query: InputQualityQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<InputQualityWidgetData> {
    return this.inputQuality.load(query, admin.regionScope);
  }
}
