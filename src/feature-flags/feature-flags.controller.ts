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
import { CreateFeatureFlagDto } from './dto/create-feature-flag.dto.js';
import { UpdateFeatureFlagDto } from './dto/update-feature-flag.dto.js';
import { UpsertFlagOverrideDto } from './dto/upsert-flag-override.dto.js';
import { FeatureFlagsService } from './feature-flags.service.js';

@ApiTags('Feature Flags')
@ApiBearerAuth('admin-access-token')
@Controller('feature-flags')
export class FeatureFlagsController {
  constructor(private readonly featureFlagsService: FeatureFlagsService) {}

  @Post()
  @RequirePermissions(AdminPermission.FEATURE_FLAGS_WRITE)
  @ApiOperation({ summary: 'Create a new feature flag' })
  create(
    @Body() dto: CreateFeatureFlagDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.featureFlagsService.create(dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Get()
  @RequirePermissions(AdminPermission.FEATURE_FLAGS_READ)
  @ApiOperation({ summary: 'List all feature flags and org overrides' })
  findAll() {
    return this.featureFlagsService.findAll();
  }

  @Patch(':key')
  @RequirePermissions(AdminPermission.FEATURE_FLAGS_WRITE)
  @ApiOperation({ summary: 'Update a feature flag definition or global state' })
  update(
    @Param('key') key: string,
    @Body() dto: UpdateFeatureFlagDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.featureFlagsService.update(key, dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Put(':key/overrides')
  @RequirePermissions(AdminPermission.FEATURE_FLAGS_WRITE)
  @ApiOperation({ summary: 'Set an organization-level feature flag override' })
  upsertOverride(
    @Param('key') key: string,
    @Body() dto: UpsertFlagOverrideDto,
    @CurrentAdmin('id') actorId: string,
    @Req() req: Request,
  ) {
    return this.featureFlagsService.upsertOverride(key, dto, actorId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
