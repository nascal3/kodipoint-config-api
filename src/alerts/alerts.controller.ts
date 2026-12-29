import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AdminPermission } from '../common/constants/permissions.js';
import { CurrentAdmin } from '../common/decorators/current-admin.decorator.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { AlertsService } from './alerts.service.js';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto.js';
import {
  UpdateIncidentDto,
  type IncidentStatus,
} from './dto/update-incident.dto.js';

@ApiTags('Alerts & Incidents')
@ApiBearerAuth('admin-access-token')
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Post('rules')
  @RequirePermissions(AdminPermission.ALERTS_MANAGE)
  @ApiOperation({ summary: 'Create an alert threshold rule' })
  createRule(
    @Body() dto: CreateAlertRuleDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.alertsService.createRule(dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('rules')
  @RequirePermissions(AdminPermission.ALERTS_READ)
  @ApiOperation({ summary: 'List alert rules' })
  listRules() {
    return this.alertsService.listRules();
  }

  @Get('incidents')
  @RequirePermissions(AdminPermission.ALERTS_READ)
  @ApiQuery({ name: 'status', required: false, enum: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] })
  @ApiOperation({ summary: 'List alert incidents' })
  listIncidents(@Query('status') status?: IncidentStatus) {
    return this.alertsService.listIncidents(status);
  }

  @Patch('incidents/:id')
  @RequirePermissions(AdminPermission.ALERTS_MANAGE)
  @ApiOperation({ summary: 'Acknowledge or resolve an incident' })
  updateIncident(
    @Param('id') id: string,
    @Body() dto: UpdateIncidentDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.alertsService.updateIncident(id, dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
