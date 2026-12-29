import { Module } from '@nestjs/common';
import { CoreApiClientService } from './core-api-client.service.js';

@Module({
  providers: [CoreApiClientService],
  exports: [CoreApiClientService],
})
export class CoreApiClientModule {}
