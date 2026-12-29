import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { DatabaseService } from '../database/database.service.js';
import type { DlqActionDto } from './dto/dlq-action.dto.js';

export const MANAGED_QUEUES = [
  'kodipoint_queue',
  'email_dlq',
  'sms_dlq',
] as const;

export const DEAD_LETTER_QUEUES = ['email_dlq', 'sms_dlq'] as const;

const REDACTED_FIELDS = new Set([
  'email',
  'to',
  'phone',
  'phoneNumber',
  'contentBase64',
  'password',
  'token',
]);

export function redactPayload(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactPayload(item));
  }

  if (typeof value === 'object' && value !== null) {
    const result: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (REDACTED_FIELDS.has(key)) {
        result[key] =
          key === 'contentBase64'
            ? '[REDACTED_ATTACHMENT]'
            : typeof entry === 'string' && entry.length > 4
              ? `${entry.slice(0, 2)}***${entry.slice(-2)}`
              : '[REDACTED]';
      } else {
        result[key] = redactPayload(entry);
      }
    }
    return result;
  }

  return value;
}

@Injectable()
export class QueuesMonitorService {
  private readonly logger = new Logger(QueuesMonitorService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: DatabaseService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  private getMgmtConfig() {
    const baseUrl = (
      this.configService.get<string>('RABBITMQ_MGMT_URL') ??
      'http://localhost:15672'
    ).replace(/\/$/, '');
    const user =
      this.configService.get<string>('RABBITMQ_MGMT_USER') ?? 'kodipoint';
    const pass =
      this.configService.get<string>('RABBITMQ_MGMT_PASS') ?? 'kodipoint';
    const auth = Buffer.from(`${user}:${pass}`).toString('base64');

    return {
      baseUrl,
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
    };
  }

  private assertDeadLetterQueue(queueName: string): void {
    if (
      !DEAD_LETTER_QUEUES.includes(
        queueName as (typeof DEAD_LETTER_QUEUES)[number],
      )
    ) {
      throw new BadRequestException(
        `Queue "${queueName}" is not a manageable dead-letter queue (${DEAD_LETTER_QUEUES.join(', ')})`,
      );
    }
  }

  async getQueuesSummary() {
    const { baseUrl, headers } = this.getMgmtConfig();
    const response = await fetch(`${baseUrl}/api/queues/%2F`, {
      headers,
      signal: AbortSignal.timeout(5_000),
    }).catch((error: unknown) => {
      throw new ServiceUnavailableException(
        `RabbitMQ Management API unreachable: ${error instanceof Error ? error.message : String(error)}`,
      );
    });

    if (!response.ok) {
      throw new ServiceUnavailableException(
        `RabbitMQ Management API returned HTTP ${response.status}`,
      );
    }

    const queues = (await response.json()) as Array<{
      name: string;
      messages?: number;
      messages_ready?: number;
      messages_unacknowledged?: number;
      consumers?: number;
      message_stats?: {
        publish_details?: { rate?: number };
        deliver_get_details?: { rate?: number };
      };
    }>;

    const filtered = queues
      .filter((queue) =>
        MANAGED_QUEUES.includes(queue.name as (typeof MANAGED_QUEUES)[number]),
      )
      .map((queue) => ({
        name: queue.name,
        messages: queue.messages ?? 0,
        messagesReady: queue.messages_ready ?? 0,
        messagesUnack: queue.messages_unacknowledged ?? 0,
        consumers: queue.consumers ?? 0,
        publishRate: queue.message_stats?.publish_details?.rate ?? 0,
        deliverRate: queue.message_stats?.deliver_get_details?.rate ?? 0,
      }));

    await Promise.all(
      filtered.map(async (item) => {
        try {
          await this.prisma.db.orm.public.QueueMetricSnapshot.create({
            queueName: item.name,
            messagesReady: item.messagesReady,
            messagesUnack: item.messagesUnack,
            consumers: item.consumers,
            publishRate: String(item.publishRate) as never,
            deliverRate: String(item.deliverRate) as never,
            capturedAt: new Date() as never,
          });
        } catch (error) {
          this.logger.warn(
            `Could not persist queue snapshot for ${item.name}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }),
    );

    return filtered;
  }

  async peekDeadLetterQueue(queueName: string, count = 10) {
    this.assertDeadLetterQueue(queueName);
    const { baseUrl, headers } = this.getMgmtConfig();
    const safeCount = Math.min(Math.max(count, 1), 50);

    const response = await fetch(
      `${baseUrl}/api/queues/%2F/${encodeURIComponent(queueName)}/get`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          count: safeCount,
          ackmode: 'ack_requeue_true',
          encoding: 'auto',
        }),
        signal: AbortSignal.timeout(5_000),
      },
    );

    if (!response.ok) {
      throw new ServiceUnavailableException(
        `Failed to peek ${queueName}: HTTP ${response.status}`,
      );
    }

    const messages = (await response.json()) as Array<{
      payload?: string;
      payload_bytes?: number;
      redelivered?: boolean;
      routing_key?: string;
    }>;

    return messages.map((message) => {
      let parsed: unknown = message.payload;
      if (typeof message.payload === 'string') {
        try {
          parsed = JSON.parse(message.payload) as unknown;
        } catch {
          parsed = message.payload;
        }
      }

      return {
        routingKey: message.routing_key ?? null,
        redelivered: Boolean(message.redelivered),
        payloadBytes: message.payload_bytes ?? 0,
        payload: redactPayload(parsed),
      };
    });
  }

  async replayDeadLetterQueue(
    queueName: string,
    dto: DlqActionDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    this.assertDeadLetterQueue(queueName);
    const { baseUrl, headers } = this.getMgmtConfig();

    const response = await fetch(
      `${baseUrl}/api/queues/%2F/${encodeURIComponent(queueName)}/get`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          count: dto.count,
          ackmode: 'ack_requeue_false',
          encoding: 'auto',
        }),
        signal: AbortSignal.timeout(5_000),
      },
    );

    if (!response.ok) {
      throw new ServiceUnavailableException(
        `Failed to pop messages from ${queueName}: HTTP ${response.status}`,
      );
    }

    const messages = (await response.json()) as Array<{
      payload?: string;
      properties?: Record<string, unknown>;
    }>;

    let replayed = 0;
    for (const msg of messages) {
      let body = msg.payload ?? '';
      try {
        const parsed = JSON.parse(body) as { original?: unknown };
        if (parsed && typeof parsed === 'object' && 'original' in parsed) {
          body = JSON.stringify(parsed.original);
        }
      } catch {
        // Keep raw body
      }

      const pubResponse = await fetch(
        `${baseUrl}/api/exchanges/%2F/amq.default/publish`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            properties: msg.properties ?? {},
            routing_key: 'kodipoint_queue',
            payload: body,
            payload_encoding: 'string',
          }),
          signal: AbortSignal.timeout(5_000),
        },
      );

      if (pubResponse.ok) {
        replayed += 1;
      }
    }

    await this.auditLogs.record({
      adminId: actorId,
      action: 'DLQ_REPLAYED',
      targetType: 'queue',
      targetId: queueName,
      reason: dto.reason,
      afterState: { requested: dto.count, fetched: messages.length, replayed },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      queue: queueName,
      fetched: messages.length,
      replayed,
      targetQueue: 'kodipoint_queue',
    };
  }

  async purgeDeadLetterQueue(
    queueName: string,
    actorId: string,
    reason?: string,
    meta: RequestMeta = {},
  ) {
    this.assertDeadLetterQueue(queueName);
    const { baseUrl, headers } = this.getMgmtConfig();

    const response = await fetch(
      `${baseUrl}/api/queues/%2F/${encodeURIComponent(queueName)}/contents`,
      {
        method: 'DELETE',
        headers,
        signal: AbortSignal.timeout(5_000),
      },
    );

    if (!response.ok) {
      throw new ServiceUnavailableException(
        `Failed to purge ${queueName}: HTTP ${response.status}`,
      );
    }

    await this.auditLogs.record({
      adminId: actorId,
      action: 'DLQ_PURGED',
      targetType: 'queue',
      targetId: queueName,
      reason,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { queue: queueName, purged: true };
  }
}
