import { Global, Module } from '@nestjs/common';
import { ParametersController } from './parameters.controller';
import { ParametersRepository } from './parameters.repository';
import { ParametersService } from './parameters.service';
import { ParametersAdminService } from './parameters-admin.service';

/** Параметры системы — глобально: их читают почти все модули; админский API — BE-2.10. */
@Global()
@Module({
  controllers: [ParametersController],
  providers: [ParametersRepository, ParametersService, ParametersAdminService],
  exports: [ParametersService],
})
export class ParametersModule {}
