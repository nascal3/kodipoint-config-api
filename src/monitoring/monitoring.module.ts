import { Module } from '@nestjs/common';
import { MonitoringController } from './monitoring.controller.js';
import { MonitoringService } from './monitoring.service.js';
import { CoreApiProbe } from './probes/core-api.probe.js';
import { PostgresProbe } from './probes/postgres.probe.js';
import { RabbitMqProbe } from './probes/rabbitmq.probe.js';
import { RedisProbe } from './probes/redis.probe.js';
import { RetentionService } from './retention.service.js';

@Module({
  controllers: [MonitoringController],
  providers: [
    MonitoringService,
    CoreApiProbe,
    PostgresProbe,
    RedisProbe,
    RabbitMqProbe,
    RetentionService,
  ],
  exports: [MonitoringService],
})
export class MonitoringModule {}
