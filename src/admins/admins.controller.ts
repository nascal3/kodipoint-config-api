import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AdminPermission } from '../common/constants/permissions.js';
import { CurrentAdmin } from '../common/decorators/current-admin.decorator.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { AdminsService } from './admins.service.js';
import { CreateAdminDto } from './dto/create-admin.dto.js';
import { UpdateAdminDto } from './dto/update-admin.dto.js';

@ApiTags('Admins')
@ApiBearerAuth('admin-access-token')
@Controller('admins')
export class AdminsController {
  constructor(private readonly adminsService: AdminsService) {}

  @Post()
  @RequirePermissions(AdminPermission.ADMINS_MANAGE)
  @ApiOperation({ summary: 'Create or invite a platform admin account' })
  create(
    @Body() dto: CreateAdminDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.adminsService.create(dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get()
  @RequirePermissions(AdminPermission.ADMINS_READ)
  @ApiOperation({ summary: 'List all platform admin accounts' })
  findAll() {
    return this.adminsService.findAll();
  }

  @Get(':id')
  @RequirePermissions(AdminPermission.ADMINS_READ)
  @ApiOperation({ summary: 'Get a single platform admin account' })
  findOne(@Param('id') id: string) {
    return this.adminsService.findOne(id);
  }

  @Patch(':id')
  @RequirePermissions(AdminPermission.ADMINS_MANAGE)
  @ApiOperation({ summary: 'Update admin role, profile, or status' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAdminDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.adminsService.update(id, dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
