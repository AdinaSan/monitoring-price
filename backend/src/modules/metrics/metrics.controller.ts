import {
  Body,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AdminController } from '../../common/decorators/admin-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ErrorCode } from '../../common/errors/error-code.enum';
import type { ActorContext } from '../../common/http/actor-context';
import { ApiTag } from '../../common/swagger/api-tags';
import { Actor } from '../access/decorators/current-admin.decorator';
import { RequirePermissions } from '../access/decorators/require-permissions.decorator';
import { Permission } from '../access/permission.enum';
import {
  type CheckFormula,
  CheckFormulaSchema,
  type FormulaCatalog,
  FormulaCatalogSchema,
  type FormulaCheck,
  FormulaCheckSchema,
} from './dto/formula-check.dto';
import {
  type CreateMetric,
  CreateMetricSchema,
  type Metric,
  MetricCodeParamsSchema,
  MetricListSchema,
  MetricSchema,
  type UpdateMetric,
  UpdateMetricSchema,
} from './dto/metric.dto';
import { checkFormula, formulaCatalog } from './formula-check';
import { METRICS_DOCS } from './metrics.docs';
import { MetricsService } from './metrics.service';

const METRIC_OK = { description: 'Метрика.', standardSchema: MetricSchema };

@AdminController('metrics', ApiTag.AdminMetrics)
@RequirePermissions(Permission.SettingsManage)
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Get()
  @ApiOperation({
    summary: 'Метрики и формулы',
    description: METRICS_DOCS.list,
  })
  @ApiOkResponse({
    description: 'Все метрики.',
    standardSchema: MetricListSchema,
  })
  @ApiStandardErrors()
  async list(): Promise<{ items: Metric[] }> {
    return { items: await this.metrics.list() };
  }

  @Get('catalog')
  @ApiOperation({
    summary: 'Поля и функции формул',
    description: METRICS_DOCS.catalog,
  })
  @ApiOkResponse({
    description: 'Справочник для редактора.',
    standardSchema: FormulaCatalogSchema,
  })
  @ApiStandardErrors()
  catalog(): FormulaCatalog {
    return formulaCatalog();
  }

  @Post('check')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Проверить формулу',
    description: METRICS_DOCS.check,
  })
  @ApiOkResponse({
    description: 'Итог проверки.',
    standardSchema: FormulaCheckSchema,
  })
  @ApiStandardErrors()
  check(
    @Body({ schema: CheckFormulaSchema }) body: CheckFormula,
  ): FormulaCheck {
    return checkFormula(body.formula);
  }

  @Post()
  @ApiOperation({
    summary: 'Добавить метрику',
    description: METRICS_DOCS.create,
  })
  @ApiCreatedResponse(METRIC_OK)
  @ApiStandardErrors(
    ErrorCode.METRIC_FORMULA_INVALID,
    ErrorCode.METRIC_CODE_TAKEN,
  )
  create(
    @Body({ schema: CreateMetricSchema }) body: CreateMetric,
    @Actor() actor: ActorContext,
  ): Promise<Metric> {
    return this.metrics.create(body, actor);
  }

  @Patch(':code')
  @ApiOperation({
    summary: 'Изменить метрику',
    description: METRICS_DOCS.update,
  })
  @ApiOkResponse(METRIC_OK)
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.METRIC_FORMULA_INVALID)
  update(
    @Param({ schema: MetricCodeParamsSchema }) params: { code: string },
    @Body({ schema: UpdateMetricSchema }) body: UpdateMetric,
    @Actor() actor: ActorContext,
  ): Promise<Metric> {
    return this.metrics.update(params.code, body, actor);
  }

  @Post(':code/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Вернуть стандартную метрику',
    description: METRICS_DOCS.reset,
  })
  @ApiOkResponse(METRIC_OK)
  @ApiStandardErrors(ErrorCode.CONFLICT)
  reset(
    @Param({ schema: MetricCodeParamsSchema }) params: { code: string },
    @Actor() actor: ActorContext,
  ): Promise<Metric> {
    return this.metrics.reset(params.code, actor);
  }

  @Delete(':code')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Удалить свою метрику',
    description: METRICS_DOCS.remove,
  })
  @ApiNoContentResponse({ description: 'Метрика удалена (в архив).' })
  @ApiStandardErrors(ErrorCode.NOT_FOUND, ErrorCode.CONFLICT)
  remove(
    @Param({ schema: MetricCodeParamsSchema }) params: { code: string },
    @Actor() actor: ActorContext,
  ): Promise<void> {
    return this.metrics.remove(params.code, actor);
  }
}
