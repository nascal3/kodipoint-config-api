import { Module } from '@nestjs/common';
import { CoreApiClientModule } from '../core-api-client/core-api-client.module.js';
import { ModerationController } from './moderation.controller.js';
import { ModerationService } from './moderation.service.js';

@Module({
  imports: [CoreApiClientModule],
  controllers: [ModerationController],
  providers: [ModerationService],
  exports: [ModerationService],
})
export class ModerationModule {}
