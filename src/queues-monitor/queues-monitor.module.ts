import { Module } from '@nestjs/common';
import { QueuesMonitorController } from './queues-monitor.controller.js';
import { QueuesMonitorService } from './queues-monitor.service.js';

@Module({
  controllers: [QueuesMonitorController],
  providers: [QueuesMonitorService],
  exports: [QueuesMonitorService],
})
export class QueuesMonitorModule {}
