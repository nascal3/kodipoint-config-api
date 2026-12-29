import { Module } from '@nestjs/common';
import { EventsConsumer } from './events.consumer.js';
import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';

@Module({
  controllers: [EventsController],
  providers: [EventsService, EventsConsumer],
  exports: [EventsService],
})
export class EventsModule {}
