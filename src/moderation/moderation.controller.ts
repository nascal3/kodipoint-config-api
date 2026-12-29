import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AdminPermission } from '../common/constants/permissions.js';
import { CurrentAdmin } from '../common/decorators/current-admin.decorator.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { UpdateOrgStatusDto } from './dto/update-org-status.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { ModerationService } from './moderation.service.js';

@ApiTags('Moderation')
@ApiBearerAuth('admin-access-token')
@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @Get('organizations')
  @RequirePermissions(AdminPermission.MODERATION_READ)
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiOperation({ summary: 'List organizations from kodipoint core DB (read-only)' })
  listOrganizations(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.moderationService.listOrganizations(
      limit ? Number(limit) : 50,
      offset ? Number(offset) : 0,
    );
  }

  @Get('organizations/:id')
  @RequirePermissions(AdminPermission.MODERATION_READ)
  @ApiOperation({ summary: 'Inspect organization members and permissions' })
  getOrganizationDetail(@Param('id') id: string) {
    return this.moderationService.getOrganizationDetail(id);
  }

  @Patch('organizations/:id/status')
  @RequirePermissions(AdminPermission.MODERATION_WRITE)
  @ApiOperation({ summary: 'Activate or deactivate an organization via Core API' })
  updateOrganizationStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrgStatusDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.moderationService.updateOrganizationStatus(id, dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('users')
  @RequirePermissions(AdminPermission.MODERATION_READ)
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiOperation({ summary: 'List users from kodipoint core DB (read-only)' })
  listUsers(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.moderationService.listUsers(
      limit ? Number(limit) : 50,
      offset ? Number(offset) : 0,
    );
  }

  @Patch('users/:id/status')
  @RequirePermissions(AdminPermission.MODERATION_WRITE)
  @ApiOperation({ summary: 'Activate, deactivate, or ban a user via Core API' })
  updateUserStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.moderationService.updateUserStatus(id, dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
