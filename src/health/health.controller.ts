import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator.js';

@ApiTags('Health')
@Public()
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Dashboard API liveness check' })
  check(): { status: string; service: string; timestamp: string } {
    return {
      status: 'ok',
      service: 'kodipoint-dashboard-api',
      timestamp: new Date().toISOString(),
    };
  }
}
