import { Injectable } from '@nestjs/common';
import { RedisService } from '../../redis/redis.service.js';
import type { ProbeResult } from './probe.types.js';

@Injectable()
export class RedisProbe {
  constructor(private readonly redis: RedisService) {}

  async run(): Promise<ProbeResult> {
    const checkedAt = new Date().toISOString();

    try {
      const ping = await this.redis.ping();
      return {
        service: 'REDIS',
        status: ping.ok ? 'UP' : 'DOWN',
        latencyMs: ping.latencyMs,
        details: { status: this.redis.client.status },
        checkedAt,
      };
    } catch (error) {
      return {
        service: 'REDIS',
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
