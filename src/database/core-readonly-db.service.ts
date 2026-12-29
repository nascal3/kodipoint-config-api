import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, type QueryResult, type QueryResultRow } from 'pg';

@Injectable()
export class CoreReadonlyDatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(CoreReadonlyDatabaseService.name);
  private readonly pool: Pool | null;

  constructor(private readonly configService: ConfigService) {
    const coreDatabaseUrl = this.configService.get<string>('CORE_DATABASE_URL');

    if (!coreDatabaseUrl) {
      this.logger.warn(
        'CORE_DATABASE_URL is not set; read-only core DB queries are disabled.',
      );
      this.pool = null;
      return;
    }

    this.pool = new Pool({
      connectionString: coreDatabaseUrl,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 5_000,
    });
  }

  isConfigured(): boolean {
    return this.pool !== null;
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<QueryResult<T>> {
    if (!this.pool) {
      throw new Error('CORE_DATABASE_URL is not configured');
    }

    return this.pool.query<T>(text, values);
  }

  async ping(): Promise<{ ok: boolean; latencyMs: number }> {
    const startedAt = Date.now();
    await this.query('SELECT 1');
    return {
      ok: true,
      latencyMs: Date.now() - startedAt,
    };
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.logger.log('Core read-only database pool closed');
    }
  }
}
