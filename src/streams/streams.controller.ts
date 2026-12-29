import { Controller, Sse, type MessageEvent } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Observable } from 'rxjs';
import { AdminPermission } from '../common/constants/permissions.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { StreamsService } from './streams.service.js';

@ApiTags('Streams (SSE)')
@ApiBearerAuth('admin-access-token')
@Controller('streams')
export class StreamsController {
  constructor(private readonly streamsService: StreamsService) {}

  @Sse('health')
  @RequirePermissions(AdminPermission.MONITORING_READ)
  @ApiOperation({ summary: 'Live Server-Sent Events stream for health probes' })
  healthStream(): Observable<MessageEvent> {
    return this.streamsService.subscribe('health');
  }

  @Sse('events')
  @RequirePermissions(AdminPermission.EVENTS_READ)
  @ApiOperation({ summary: 'Live Server-Sent Events stream for activity events' })
  eventsStream(): Observable<MessageEvent> {
    return this.streamsService.subscribe('events');
  }

  @Sse('incidents')
  @RequirePermissions(AdminPermission.ALERTS_READ)
  @ApiOperation({ summary: 'Live Server-Sent Events stream for alert incidents' })
  incidentsStream(): Observable<MessageEvent> {
    return this.streamsService.subscribe('incidents');
  }
}
