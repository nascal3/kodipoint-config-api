import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Pool } from 'pg';

@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(private readonly configService: ConfigService) {}

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async pruneExpiredRecords(): Promise<void> {
    const databaseUrl = this.configService.get<string>('DATABASE_URL');
    if (!databaseUrl) {
      return;
    }

    const retentionDays = Math.max(
      Number(this.configService.get<string>('RETENTION_DAYS') ?? 30),
      1,
    );

    const pool = new Pool({ connectionString: databaseUrl, max: 1 });
    try {
      const intervalParam = `${retentionDays} days`;
      const [health, queues, events] = await Promise.all([
        pool.query(
          `DELETE FROM health_check_snapshots WHERE checked_at < NOW() - $1::interval`,
          [intervalParam],
        ),
        pool.query(
          `DELETE FROM queue_metric_snapshots WHERE captured_at < NOW() - $1::interval`,
          [intervalParam],
        ),
        pool.query(
          `DELETE FROM activity_events WHERE occurred_at < NOW() - $1::interval`,
          [intervalParam],
        ),
      ]);

      this.logger.log(
        `Retention prune (>${retentionDays}d): health=${health.rowCount ?? 0}, queues=${queues.rowCount ?? 0}, events=${events.rowCount ?? 0}`,
      );
    } catch (error) {
      this.logger.warn(
        `Retention prune failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      await pool.end().catch(() => undefined);
    }
  }
}
