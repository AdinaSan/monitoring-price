import { Body, Get, HttpCode, HttpStatus, Put } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { AppController } from '../../common/decorators/app-controller.decorator';
import { ApiStandardErrors } from '../../common/decorators/api-error-responses.decorator';
import { ApiTag } from '../../common/swagger/api-tags';
import { APP_AUTH_DOCS } from './app-auth.docs';
import { AppAuthService } from './app-auth.service';
import { CurrentOperator } from './app-principal';
import type { AuthenticatedOperator } from './app-sessions.service';
import {
  APP_OPERATOR_EXAMPLE,
  type AppOperator,
  AppOperatorSchema,
  type UpdateAppLanguageRequest,
  UpdateAppLanguageRequestSchema,
} from './dto/app-auth.dto';

@AppController('me', ApiTag.AppAuth)
export class AppMeController {
  constructor(private readonly auth: AppAuthService) {}

  @Get()
  @ApiOperation({ summary: 'Текущий оператор', description: APP_AUTH_DOCS.me })
  @ApiOkResponse({
    description: 'Профиль оператора.',
    standardSchema: AppOperatorSchema,
    example: APP_OPERATOR_EXAMPLE,
  })
  getMe(
    @CurrentOperator() operator: AuthenticatedOperator,
  ): Promise<AppOperator> {
    return this.auth.me(operator.operatorId);
  }

  @Put('language')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Сохранить язык оператора',
    description: APP_AUTH_DOCS.language,
  })
  @ApiNoContentResponse({ description: 'Язык сохранён.' })
  @ApiStandardErrors()
  async setLanguage(
    @CurrentOperator() operator: AuthenticatedOperator,
    @Body({ schema: UpdateAppLanguageRequestSchema })
    body: UpdateAppLanguageRequest,
  ): Promise<void> {
    await this.auth.setLanguage(operator.operatorId, body.language);
  }
}
