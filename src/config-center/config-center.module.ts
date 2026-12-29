import { Module } from '@nestjs/common';
import { FeatureFlagsModule } from '../feature-flags/feature-flags.module.js';
import { FrontendConfigModule } from '../frontend-config/frontend-config.module.js';
import { ConfigCenterController } from './config-center.controller.js';
import { ConfigCenterService } from './config-center.service.js';
import { PublicConfigController } from './public-config.controller.js';

@Module({
  imports: [FeatureFlagsModule, FrontendConfigModule],
  controllers: [ConfigCenterController, PublicConfigController],
  providers: [ConfigCenterService],
  exports: [ConfigCenterService],
})
export class ConfigCenterModule {}
