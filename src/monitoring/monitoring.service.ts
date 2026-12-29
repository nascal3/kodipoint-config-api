import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { DatabaseService } from '../database/database.service.js';
import { StreamsService } from '../streams/streams.service.js';
import { CoreApiProbe } from './probes/core-api.probe.js';
import { PostgresProbe } from './probes/postgres.probe.js';
import type { ProbeResult, ProbeServiceName } from './probes/probe.types.js';
import { RabbitMqProbe } from './probes/rabbitmq.probe.js';
import { RedisProbe } from './probes/redis.probe.js';

@Injectable()
export class MonitoringService {
  private readonly logger = new Logger(MonitoringService.name);
  private lastSnapshot: ProbeResult[] = [];

  constructor(
    private readonly prisma: DatabaseService,
    private readonly streams: StreamsService,
    private readonly coreApiProbe: CoreApiProbe,
    private readonly postgresProbe: PostgresProbe,
    private readonly redisProbe: RedisProbe,
    private readonly rabbitMqProbe: RabbitMqProbe,
  ) {}

  @Interval(30_000)
  async scheduledProbe(): Promise<void> {
    await this.runAllProbes();
  }

  async runAllProbes(): Promise<ProbeResult[]> {
    const results = await Promise.all([
      this.coreApiProbe.run(),
      this.postgresProbe.run(),
      this.redisProbe.run(),
      this.rabbitMqProbe.run(),
    ]);

    this.lastSnapshot = results;
    this.streams.emit('health', 'health.snapshot', {
      checkedAt: new Date().toISOString(),
      services: results,
    });

    await Promise.all(
      results.map(async (result) => {
        try {
          await this.prisma.db.orm.public.HealthCheckSnapshot.create({
            service: result.service,
            status: result.status,
            latencyMs: result.latencyMs,
            details: result.details as never,
            checkedAt: new Date(result.checkedAt) as never,
          });
        } catch (error) {
          this.logger.warn(
            `Could not persist health snapshot for ${result.service}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }),
    );

    return results;
  }

  getLatestStatus() {
    return {
      services: this.lastSnapshot,
      overall:
        this.lastSnapshot.length === 0
          ? 'UNKNOWN'
          : this.lastSnapshot.every((item) => item.status === 'UP')
            ? 'UP'
            : this.lastSnapshot.some((item) => item.status === 'DOWN')
              ? 'DOWN'
              : 'DEGRADED',
    };
  }

  async getHistory(service?: ProbeServiceName, limit = 100) {
    const records = service
      ? await this.prisma.db.orm.public.HealthCheckSnapshot.where({
          service,
        }).all()
      : await this.prisma.db.orm.public.HealthCheckSnapshot.all();

    return [...records]
      .sort((a, b) => String(b.checkedAt).localeCompare(String(a.checkedAt)))
      .slice(0, Math.min(Math.max(limit, 1), 500));
  }
}
