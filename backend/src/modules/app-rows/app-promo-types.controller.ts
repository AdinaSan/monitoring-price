import { Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { AppController } from '../../common/decorators/app-controller.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import {
  type AppPromoTypeList,
  AppPromoTypeListSchema,
} from './dto/app-promo-type.dto';
import { AppPromoTypesRepository } from './queries/app-promo-types.repository';

@AppController('promo-types', ApiTag.AppRows)
export class AppPromoTypesController {
  constructor(private readonly promoTypes: AppPromoTypesRepository) {}

  @Get()
  @ApiOperation({
    summary: 'Механики промо',
    description:
      'Типы промо для карточки SKU (BE-4.03): видимые операторам и не в архиве, в порядке из настроек. Названия на трёх языках; `input_fields` — какие поля показать. Скрытые и архивные типы в `PATCH /app/rows/{id}` дают 422.',
  })
  @ApiOkResponse({
    description: 'Список механик.',
    standardSchema: AppPromoTypeListSchema,
  })
  @ApiStandardErrors()
  list(): Promise<AppPromoTypeList> {
    return this.promoTypes.list();
  }
}
