import { Module } from '@nestjs/common';
import { FrontendConfigController } from './frontend-config.controller.js';
import { FrontendConfigService } from './frontend-config.service.js';

@Module({
  controllers: [FrontendConfigController],
  providers: [FrontendConfigService],
  exports: [FrontendConfigService],
})
export class FrontendConfigModule {}
