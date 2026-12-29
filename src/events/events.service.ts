import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { StreamsService } from '../streams/streams.service.js';
import type { IngestEventDto } from './dto/ingest-event.dto.js';
import type { QueryEventsDto } from './dto/query-events.dto.js';

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly streams: StreamsService,
  ) {}

  async ingest(dto: IngestEventDto) {
    const record = await this.prisma.db.orm.public.ActivityEvent.create({
      source: dto.source,
      eventType: dto.eventType,
      level: dto.level ?? 'INFO',
      orgId: dto.orgId ?? null,
      userId: dto.userId ?? null,
      requestId: dto.requestId ?? null,
      httpMethod: dto.httpMethod ?? null,
      httpPath: dto.httpPath ?? null,
      statusCode: dto.statusCode ?? null,
      durationMs: dto.durationMs ?? null,
      message: dto.message,
      metadata: (dto.metadata ?? null) as never,
      occurredAt: (dto.occurredAt ? new Date(dto.occurredAt) : new Date()) as never,
    });

    this.streams.emit('events', 'activity.event', record);
    return record;
  }

  async findAll(query: QueryEventsDto) {
    const where: Record<string, string> = {};
    if (query.level) {
      where['level'] = query.level;
    }
    if (query.source) {
      where['source'] = query.source;
    }
    if (query.eventType) {
      where['eventType'] = query.eventType;
    }
    if (query.orgId) {
      where['orgId'] = query.orgId;
    }
    if (query.userId) {
      where['userId'] = query.userId;
    }

    const records = await this.prisma.db.orm.public.ActivityEvent.where(
      where as never,
    ).all();

    const limit = query.limit ?? 100;
    return [...records]
      .sort((a, b) => String(b.occurredAt).localeCompare(String(a.occurredAt)))
      .slice(0, limit);
  }
}
