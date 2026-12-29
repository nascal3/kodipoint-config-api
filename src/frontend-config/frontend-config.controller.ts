import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AdminPermission } from '../common/constants/permissions.js';
import { CurrentAdmin } from '../common/decorators/current-admin.decorator.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { CreateBannerDto } from './dto/create-banner.dto.js';
import { UpdateBannerDto } from './dto/update-banner.dto.js';
import { UpsertReleasePolicyDto } from './dto/upsert-release-policy.dto.js';
import { FrontendConfigService } from './frontend-config.service.js';

@ApiTags('Frontend Config')
@ApiBearerAuth('admin-access-token')
@Controller('frontend-config')
export class FrontendConfigController {
  constructor(private readonly frontendConfigService: FrontendConfigService) {}

  @Post('banners')
  @RequirePermissions(AdminPermission.FRONTEND_CONFIG_WRITE)
  @ApiOperation({ summary: 'Create a banner for kodipoint-ng-frontend' })
  createBanner(
    @Body() dto: CreateBannerDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.frontendConfigService.createBanner(dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('banners')
  @RequirePermissions(AdminPermission.FRONTEND_CONFIG_READ)
  @ApiOperation({ summary: 'List all frontend banners' })
  listBanners() {
    return this.frontendConfigService.listBanners();
  }

  @Patch('banners/:id')
  @RequirePermissions(AdminPermission.FRONTEND_CONFIG_WRITE)
  @ApiOperation({ summary: 'Update a frontend banner' })
  updateBanner(
    @Param('id') id: string,
    @Body() dto: UpdateBannerDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.frontendConfigService.updateBanner(id, dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get('release-policies')
  @RequirePermissions(AdminPermission.FRONTEND_CONFIG_READ)
  @ApiOperation({ summary: 'List frontend release policies' })
  listReleasePolicies() {
    return this.frontendConfigService.listReleasePolicies();
  }

  @Put('release-policies')
  @RequirePermissions(AdminPermission.FRONTEND_CONFIG_WRITE)
  @ApiOperation({ summary: 'Create or update a frontend release policy' })
  upsertReleasePolicy(
    @Body() dto: UpsertReleasePolicyDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.frontendConfigService.upsertReleasePolicy(dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
