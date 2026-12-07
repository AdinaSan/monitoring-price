import { Module } from '@nestjs/common';
import { BotHeartbeatController } from './bot-heartbeat.controller';
import { BotStatusController } from './bot-status.controller';
import { BotStatusRepository } from './bot-status.repository';
import { BotStatusService } from './bot-status.service';

/** Пульс бота и статус «онлайн» для админки (BOT-4.06). */
@Module({
  controllers: [BotHeartbeatController, BotStatusController],
  providers: [BotStatusRepository, BotStatusService],
})
export class BotStatusModule {}
