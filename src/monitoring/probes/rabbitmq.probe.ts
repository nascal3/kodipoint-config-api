import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ProbeResult } from './probe.types.js';

@Injectable()
export class RabbitMqProbe {
  constructor(private readonly configService: ConfigService) {}

  async run(): Promise<ProbeResult> {
    const baseUrl =
      this.configService.get<string>('RABBITMQ_MGMT_URL') ??
      'http://localhost:15672';
    const user =
      this.configService.get<string>('RABBITMQ_MGMT_USER') ?? 'kodipoint';
    const pass =
      this.configService.get<string>('RABBITMQ_MGMT_PASS') ?? 'kodipoint';
    const url = `${baseUrl.replace(/\/$/, '')}/api/overview`;
    const startedAt = Date.now();
    const checkedAt = new Date().toISOString();

    try {
      const auth = Buffer.from(`${user}:${pass}`).toString('base64');
      const response = await fetch(url, {
        headers: { Authorization: `Basic ${auth}` },
        signal: AbortSignal.timeout(5_000),
      });
      const latencyMs = Date.now() - startedAt;

      if (!response.ok) {
        return {
          service: 'RABBITMQ',
          status: 'DEGRADED',
          latencyMs,
          details: { statusCode: response.status },
          checkedAt,
        };
      }

      const data = (await response.json()) as {
        rabbitmq_version?: string;
        queue_totals?: { messages?: number; messages_ready?: number };
      };

      return {
        service: 'RABBITMQ',
        status: 'UP',
        latencyMs,
        details: {
          version: data.rabbitmq_version ?? null,
          messages: data.queue_totals?.messages ?? 0,
          messagesReady: data.queue_totals?.messages_ready ?? 0,
        },
        checkedAt,
      };
    } catch (error) {
      return {
        service: 'RABBITMQ',
        status: 'DOWN',
        latencyMs: Date.now() - startedAt,
        details: {
          error: error instanceof Error ? error.message : String(error),
        },
        checkedAt,
      };
    }
  }
}
