import { Global, Module } from '@nestjs/common';
import { Clock } from './clock';

/** Глобальные часы приложения (подменяются в тестах через overrideProvider(Clock)). */
@Global()
@Module({ providers: [Clock], exports: [Clock] })
export class TimeModule {}
