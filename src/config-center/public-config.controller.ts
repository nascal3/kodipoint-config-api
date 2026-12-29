import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator.js';
import { ConfigCenterService } from './config-center.service.js';

@ApiTags('Public Client Config')
@Public()
@Controller('public')
export class PublicConfigController {
  constructor(private readonly configCenterService: ConfigCenterService) {}

  @Get('client-config')
  @ApiOperation({
    summary: 'Public runtime config for kodipoint-ng-frontend (cached in Redis)',
  })
  @ApiQuery({ name: 'orgId', required: false })
  getClientConfig(@Query('orgId') orgId?: string) {
    return this.configCenterService.getPublicClientConfig(orgId);
  }
}
