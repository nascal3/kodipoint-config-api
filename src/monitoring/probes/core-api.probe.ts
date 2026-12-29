import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ProbeResult } from './probe.types.js';

@Injectable()
export class CoreApiProbe {
  constructor(private readonly configService: ConfigService) {}

  async run(): Promise<ProbeResult> {
    const baseUrl =
      this.configService.get<string>('CORE_API_URL') ?? 'http://localhost:3000';
    const url = `${baseUrl.replace(/\/$/, '')}/api/v1/health`;
    const startedAt = Date.now();
    const checkedAt = new Date().toISOString();

    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(5_000),
      });
      const latencyMs = Date.now() - startedAt;
      const body = await response.json().catch(() => null);

      return {
        service: 'CORE_API',
        status: response.ok ? 'UP' : 'DEGRADED',
        latencyMs,
        details: { url, statusCode: response.status, body },
        checkedAt,
      };
    } catch (error) {
      return {
        service: 'CORE_API',
        status: 'DOWN',
        latencyMs: Date.now() - startedAt,
        details: {
          url,
          error: error instanceof Error ? error.message : String(error),
        },
        checkedAt,
      };
    }
  }
}
