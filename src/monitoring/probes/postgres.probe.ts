import { Injectable } from '@nestjs/common';
import { CoreReadonlyDatabaseService } from '../../database/core-readonly-db.service.js';
import type { ProbeResult } from './probe.types.js';

@Injectable()
export class PostgresProbe {
  constructor(private readonly coreDb: CoreReadonlyDatabaseService) {}

  async run(): Promise<ProbeResult> {
    const checkedAt = new Date().toISOString();

    if (!this.coreDb.isConfigured()) {
      return {
        service: 'POSTGRES_CORE',
        status: 'DEGRADED',
        latencyMs: null,
        details: { reason: 'CORE_DATABASE_URL is not configured' },
        checkedAt,
      };
    }

    try {
      const ping = await this.coreDb.ping();
      const connections = await this.coreDb.query<{ active: string }>(
        'SELECT COUNT(*)::text AS active FROM pg_stat_activity WHERE datname = current_database()',
      );

      return {
        service: 'POSTGRES_CORE',
        status: ping.ok ? 'UP' : 'DOWN',
        latencyMs: ping.latencyMs,
        details: {
          activeConnections: Number(connections.rows[0]?.active ?? 0),
        },
        checkedAt,
      };
    } catch (error) {
      return {
        service: 'POSTGRES_CORE',
        status: 'DOWN',
        latencyMs: null,
        details: {
          error: error instanceof Error ? error.message : String(error),
        },
        checkedAt,
      };
    }
  }
}
