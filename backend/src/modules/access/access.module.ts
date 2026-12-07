import { Module } from '@nestjs/common';
import { AccessService } from './access.service';
import { RolesController } from './roles.controller';
import { UserRegionsRepository } from './user-regions.repository';

/**
 * RBAC (BE-1.06): матрица прав, principal, зона видимости по регионам, матрица для экрана «Роли».
 * Глобальные PermissionsGuard и CommercialFieldsInterceptor подключены в AppModule.
 */
@Module({
  controllers: [RolesController],
  providers: [AccessService, UserRegionsRepository],
  exports: [AccessService],
})
export class AccessModule {}
