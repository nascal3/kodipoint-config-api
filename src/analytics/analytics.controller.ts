import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminPermission } from '../common/constants/permissions.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { AnalyticsService } from './analytics.service.js';

@ApiTags('Analytics (Read-Only Core DB)')
@ApiBearerAuth('admin-access-token')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  @RequirePermissions(AdminPermission.ANALYTICS_READ)
  @ApiOperation({ summary: 'Platform-wide counts for orgs, users, properties, units, tenancies' })
  getOverview() {
    return this.analyticsService.getOverview();
  }

  @Get('financials')
  @RequirePermissions(AdminPermission.ANALYTICS_READ)
  @ApiOperation({ summary: 'Invoice, payment method, and SMS/email delivery summary' })
  getFinancialSummary() {
    return this.analyticsService.getFinancialSummary();
  }
}
