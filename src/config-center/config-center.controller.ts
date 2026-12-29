import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AdminPermission } from '../common/constants/permissions.js';
import { CurrentAdmin } from '../common/decorators/current-admin.decorator.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { ConfigCenterService } from './config-center.service.js';
import { QueryConfigDto } from './dto/query-config.dto.js';
import { RollbackConfigDto } from './dto/rollback-config.dto.js';
import { UpsertConfigDto } from './dto/upsert-config.dto.js';

@ApiTags('Config Center')
@ApiBearerAuth('admin-access-token')
@Controller('config')
export class ConfigCenterController {
  constructor(private readonly configCenterService: ConfigCenterService) {}

  @Get('registry')
  @RequirePermissions(AdminPermission.CONFIG_READ)
  @ApiOperation({ summary: 'List supported runtime configuration keys and defaults' })
  getRegistry() {
    return this.configCenterService.getRegistry();
  }

  @Get()
  @RequirePermissions(AdminPermission.CONFIG_READ)
  @ApiOperation({ summary: 'List persisted runtime configurations' })
  findAll(@Query() query: QueryConfigDto) {
    return this.configCenterService.findAll(query);
  }

  @Put()
  @RequirePermissions(AdminPermission.CONFIG_WRITE)
  @ApiOperation({ summary: 'Create or update a versioned runtime configuration' })
  upsert(
    @Body() dto: UpsertConfigDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.configCenterService.upsert(dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get(':id/history')
  @RequirePermissions(AdminPermission.CONFIG_READ)
  @ApiOperation({ summary: 'List version history for a configuration entry' })
  getHistory(@Param('id') id: string) {
    return this.configCenterService.getHistory(id);
  }

  @Post(':id/rollback')
  @RequirePermissions(AdminPermission.CONFIG_ROLLBACK)
  @ApiOperation({ summary: 'Roll back a configuration entry to a previous version' })
  rollback(
    @Param('id') id: string,
    @Body() dto: RollbackConfigDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.configCenterService.rollback(id, dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
