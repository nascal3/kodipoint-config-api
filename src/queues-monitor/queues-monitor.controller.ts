import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AdminPermission } from '../common/constants/permissions.js';
import { CurrentAdmin } from '../common/decorators/current-admin.decorator.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { DlqActionDto } from './dto/dlq-action.dto.js';
import { QueuesMonitorService } from './queues-monitor.service.js';

@ApiTags('Queues & DLQ Monitor')
@ApiBearerAuth('admin-access-token')
@Controller('queues')
export class QueuesMonitorController {
  constructor(private readonly queuesMonitorService: QueuesMonitorService) {}

  @Get()
  @RequirePermissions(AdminPermission.QUEUES_READ)
  @ApiOperation({ summary: 'Get depths and rates for kodipoint RabbitMQ queues' })
  getQueuesSummary() {
    return this.queuesMonitorService.getQueuesSummary();
  }

  @Get(':queueName/peek')
  @RequirePermissions(AdminPermission.QUEUES_READ)
  @ApiQuery({ name: 'count', required: false, type: Number })
  @ApiOperation({ summary: 'Peek redacted messages from email_dlq or sms_dlq' })
  peek(
    @Param('queueName') queueName: string,
    @Query('count') count?: string,
  ) {
    return this.queuesMonitorService.peekDeadLetterQueue(
      queueName,
      count ? Number(count) : 10,
    );
  }

  @Post(':queueName/replay')
  @RequirePermissions(AdminPermission.QUEUES_REPLAY)
  @ApiOperation({ summary: 'Replay DLQ messages back to kodipoint_queue' })
  replay(
    @Param('queueName') queueName: string,
    @Body() dto: DlqActionDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.queuesMonitorService.replayDeadLetterQueue(
      queueName,
      dto,
      actorId,
      {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      },
    );
  }

  @Delete(':queueName/purge')
  @RequirePermissions(AdminPermission.QUEUES_PURGE)
  @ApiQuery({ name: 'reason', required: false })
  @ApiOperation({ summary: 'Purge all messages from a dead-letter queue' })
  purge(
    @Param('queueName') queueName: string,
    @Query('reason') reason: string | undefined,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.queuesMonitorService.purgeDeadLetterQueue(
      queueName,
      actorId,
      reason,
      {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      },
    );
  }
}
