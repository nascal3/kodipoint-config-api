import { timingSafeEqual } from 'node:crypto';
import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminPermission } from '../common/constants/permissions.js';
import { Public } from '../common/decorators/public.decorator.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { IngestEventDto } from './dto/ingest-event.dto.js';
import { QueryEventsDto } from './dto/query-events.dto.js';
import { EventsService } from './events.service.js';

@ApiTags('Events & Logs')
@Controller('events')
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('ingest')
  @ApiOperation({
    summary: 'Internal event ingestion endpoint for kodipoint-nest-api',
  })
  ingest(
    @Body() dto: IngestEventDto,
    @Headers('x-internal-service-key') providedKey?: string,
  ) {
    const expectedKey = this.configService.get<string>(
      'CORE_INTERNAL_SERVICE_KEY',
    );

    if (!expectedKey || !providedKey) {
      throw new UnauthorizedException('Invalid internal service key');
    }

    const a = Buffer.from(providedKey);
    const b = Buffer.from(expectedKey);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Invalid internal service key');
    }

    return this.eventsService.ingest(dto);
  }

  @Get()
  @ApiBearerAuth('admin-access-token')
  @RequirePermissions(AdminPermission.EVENTS_READ)
  @ApiOperation({ summary: 'Query ingested activity, HTTP, and error events' })
  findAll(@Query() query: QueryEventsDto) {
    return this.eventsService.findAll(query);
  }
}
