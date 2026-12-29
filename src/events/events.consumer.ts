import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';
import type { IngestEventDto } from './dto/ingest-event.dto.js';
import { EventsService } from './events.service.js';

const DASHBOARD_EVENTS_QUEUE = 'dashboard_events';

@Injectable()
export class EventsConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventsConsumer.name);
  private connection: amqp.ChannelModel | null = null;
  private channel: amqp.Channel | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly eventsService: EventsService,
  ) {}

  async onModuleInit(): Promise<void> {
    const rabbitUrl = this.configService.get<string>('RABBITMQ_URL');
    if (!rabbitUrl) {
      this.logger.warn(
        'RABBITMQ_URL is not configured; dashboard_events consumer is disabled.',
      );
      return;
    }

    try {
      this.connection = await amqp.connect(rabbitUrl);
      this.channel = await this.connection.createChannel();
      await this.channel.assertQueue(DASHBOARD_EVENTS_QUEUE, { durable: true });

      await this.channel.consume(DASHBOARD_EVENTS_QUEUE, (msg) => {
        if (!msg || !this.channel) {
          return;
        }
        void this.handleMessage(msg, this.channel);
      });

      this.logger.log(
        `Consuming structured events from queue: ${DASHBOARD_EVENTS_QUEUE}`,
      );
    } catch (error) {
      this.logger.warn(
        `Could not start RabbitMQ dashboard_events consumer: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async handleMessage(
    msg: amqp.ConsumeMessage,
    channel: amqp.Channel,
  ): Promise<void> {
    try {
      const payload = JSON.parse(msg.content.toString('utf8')) as IngestEventDto;
      await this.eventsService.ingest(payload);
      channel.ack(msg);
    } catch (error) {
      this.logger.warn(
        `Failed to process dashboard_events message: ${error instanceof Error ? error.message : String(error)}`,
      );
      channel.nack(msg, false, false);
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }
}
