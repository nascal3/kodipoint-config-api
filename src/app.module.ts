import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';

import { AdminsModule } from './admins/admins.module.js';
import { AlertsModule } from './alerts/alerts.module.js';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuditLogsModule } from './audit-logs/audit-logs.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ConfigCenterModule } from './config-center/config-center.module.js';
import { CoreApiClientModule } from './core-api-client/core-api-client.module.js';
import { EventsModule } from './events/events.module.js';
import { FeatureFlagsModule } from './feature-flags/feature-flags.module.js';
import { FrontendConfigModule } from './frontend-config/frontend-config.module.js';
import { ModerationModule } from './moderation/moderation.module.js';
import { AdminJwtAuthGuard } from './common/guards/admin-jwt-auth.guard.js';
import { AdminPermissionsGuard } from './common/guards/admin-permissions.guard.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { MonitoringModule } from './monitoring/monitoring.module.js';
import { QueuesMonitorModule } from './queues-monitor/queues-monitor.module.js';
import { RedisModule } from './redis/redis.module.js';
import { StreamsModule } from './streams/streams.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    RedisModule,
    AuditLogsModule,
    AuthModule,
    AdminsModule,
    FeatureFlagsModule,
    FrontendConfigModule,
    ConfigCenterModule,
    StreamsModule,
    MonitoringModule,
    QueuesMonitorModule,
    AlertsModule,
    CoreApiClientModule,
    ModerationModule,
    EventsModule,
    AnalyticsModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: AdminJwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: AdminPermissionsGuard,
    },
  ],
})
export class AppModule {}
