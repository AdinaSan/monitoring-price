import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppConfigService } from './app-config.service';
import { ENV_FILE_PATH, NodeEnv } from './env.constants';
import { validateEnv } from './env.validate';

/**
 * Глобальный модуль конфигурации: читает .env, валидирует zod-схемой
 * и падает на старте с понятной ошибкой, если env неверный.
 * В тестах (NODE_ENV=test) .env не читается — окружение задаёт сам тест.
 */
@Global()
@Module({
  imports: [
    ConfigModule.forRoot({
      cache: true,
      envFilePath: ENV_FILE_PATH,
      ignoreEnvFile: process.env.NODE_ENV === NodeEnv.Test,
      validate: validateEnv,
    }),
  ],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
