import { Inject, Injectable } from '@nestjs/common';
import { DRIZZLE } from '../../database/database.constants';
import type { Database } from '../../database/database.types';
import { BOT_STATUS_ROW_ID, botStatus } from '../../database/schema';

/** Единственная запись последнего heartbeat бота (BOT-4.06). */
@Injectable()
export class BotStatusRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async touch(at: Date): Promise<void> {
    await this.db
      .insert(botStatus)
      .values({ id: BOT_STATUS_ROW_ID, lastSeenAt: at })
      .onConflictDoUpdate({
        target: botStatus.id,
        set: { lastSeenAt: at },
      });
  }

  async lastSeenAt(): Promise<Date | null> {
    const [row] = await this.db.select().from(botStatus).limit(1);
    return row?.lastSeenAt ?? null;
  }
}
