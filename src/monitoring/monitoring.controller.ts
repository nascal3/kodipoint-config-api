import { Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AdminPermission } from '../common/constants/permissions.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { MonitoringService } from './monitoring.service.js';
import type { ProbeServiceName } from './probes/probe.types.js';

@ApiTags('Monitoring')
@ApiBearerAuth('admin-access-token')
@Controller('monitoring')
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  @Get('status')
  @RequirePermissions(AdminPermission.MONITORING_READ)
  @ApiOperation({ summary: 'Get latest health status for all services' })
  getLatestStatus() {
    return this.monitoringService.getLatestStatus();
  }

  @Post('probe')
  @RequirePermissions(AdminPermission.MONITORING_READ)
  @ApiOperation({ summary: 'Trigger an immediate health probe across all services' })
  runAllProbes() {
    return this.monitoringService.runAllProbes();
  }

  @Get('history')
  @RequirePermissions(AdminPermission.MONITORING_READ)
  @ApiQuery({
    name: 'service',
    required: false,
    enum: ['CORE_API', 'POSTGRES_CORE', 'REDIS', 'RABBITMQ'],
  })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiOperation({ summary: 'Get historical health check snapshots' })
  getHistory(
    @Query('service') service?: ProbeServiceName,
    @Query('limit') limit?: string,
  ) {
    return this.monitoringService.getHistory(
      service,
      limit ? Number(limit) : 100,
    );
  }
}
