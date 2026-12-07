import { Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import { ApiTag } from '../../common/swagger/api-tags';
import type { AdminPrincipal } from '../access/admin-principal';
import { CurrentAdmin } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type OperatorMarkets,
  type OperatorMarketsQuery,
  OperatorMarketsQuerySchema,
  OperatorMarketsSchema,
} from './dto/operator-activity.dto';
import { OperatorIdParamSchema } from './dto/operator-requests.dto';
import {
  type OperatorCalendar,
  type OperatorCalendarQuery,
  OperatorCalendarQuerySchema,
  OperatorCalendarSchema,
  type OperatorStats,
  type OperatorStatsQuery,
  OperatorStatsQuerySchema,
  OperatorStatsSchema,
} from './dto/operator-stats.dto';
import { OperatorActivityService } from './operator-activity.service';
import { OPERATOR_PROFILE_DOCS } from './operator-profile.docs';
import { OperatorStatsService } from './operator-stats.service';
import { OperatorsService } from './operators.service';

/** Профиль оператора (BE-5.13): маркеты волны, статистика, календарь визитов. */
@AdminController('operators', ApiTag.AdminOperators)
@RequirePermissions(Permission.OperatorsView)
export class OperatorProfileController {
  constructor(
    private readonly operators: OperatorsService,
    private readonly activity: OperatorActivityService,
    private readonly stats: OperatorStatsService,
  ) {}

  @Get(':id/markets')
  @ApiOperation({
    summary: 'Маркеты оператора в волне',
    description: OPERATOR_PROFILE_DOCS.markets,
  })
  @ApiOkResponse({
    description: 'Маркеты.',
    standardSchema: OperatorMarketsSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async markets(
    @Param('id', { schema: OperatorIdParamSchema }) id: string,
    @Query({ schema: OperatorMarketsQuerySchema }) query: OperatorMarketsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<OperatorMarkets> {
    await this.operators.require(id, admin.regionScope);
    return this.activity.markets(id, query, admin.regionScope);
  }

  @Get(':id/stats')
  @ApiOperation({
    summary: 'Статистика оператора',
    description: OPERATOR_PROFILE_DOCS.stats,
  })
  @ApiOkResponse({
    description: 'Статистика.',
    standardSchema: OperatorStatsSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async statistics(
    @Param('id', { schema: OperatorIdParamSchema }) id: string,
    @Query({ schema: OperatorStatsQuerySchema }) query: OperatorStatsQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<OperatorStats> {
    await this.operators.require(id, admin.regionScope);
    return this.stats.stats(id, query);
  }

  @Get(':id/calendar')
  @ApiOperation({
    summary: 'Календарь визитов',
    description: OPERATOR_PROFILE_DOCS.calendar,
  })
  @ApiOkResponse({
    description: 'Дни месяца.',
    standardSchema: OperatorCalendarSchema,
  })
  @ApiStandardErrors(ErrorCode.NOT_FOUND)
  async calendar(
    @Param('id', { schema: OperatorIdParamSchema }) id: string,
    @Query({ schema: OperatorCalendarQuerySchema })
    query: OperatorCalendarQuery,
    @CurrentAdmin() admin: AdminPrincipal,
  ): Promise<OperatorCalendar> {
    await this.operators.require(id, admin.regionScope);
    return this.stats.calendar(id, query.month);
  }
}
