import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { RUNTIME_CONFIG_REGISTRY } from '../common/constants/config-keys.js';
import {
  REDIS_CHANNELS,
  REDIS_KEYS,
} from '../common/constants/redis-channels.js';
import { DatabaseService } from '../database/database.service.js';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service.js';
import { FrontendConfigService } from '../frontend-config/frontend-config.service.js';
import { RedisService } from '../redis/redis.service.js';
import type { QueryConfigDto } from './dto/query-config.dto.js';
import type { RollbackConfigDto } from './dto/rollback-config.dto.js';
import type { UpsertConfigDto } from './dto/upsert-config.dto.js';

const PUBLIC_CLIENT_CONFIG_TTL_SECONDS = 60;

@Injectable()
export class ConfigCenterService {
  private readonly logger = new Logger(ConfigCenterService.name);

  constructor(
    private readonly prisma: DatabaseService,
    private readonly redis: RedisService,
    private readonly auditLogs: AuditLogsService,
    private readonly featureFlags: FeatureFlagsService,
    private readonly frontendConfig: FrontendConfigService,
  ) {}

  getRegistry() {
    return RUNTIME_CONFIG_REGISTRY;
  }

  async findAll(query: QueryConfigDto = {}) {
    const where: Record<string, string> = {};
    if (query.category) {
      where['category'] = query.category;
    }
    if (query.scope) {
      where['scope'] = query.scope;
    }
    if (query.orgId) {
      where['orgId'] = query.orgId;
    }

    return this.prisma.db.orm.public.SystemConfig.where(where).all();
  }

  async getHistory(configId: string) {
    const config = await this.prisma.db.orm.public.SystemConfig.where({
      id: configId,
    }).first();

    if (!config) {
      throw new NotFoundException('Configuration entry not found');
    }

    const versions = await this.prisma.db.orm.public.SystemConfigVersion.where({
      configId,
    }).all();

    return [...versions].sort((a, b) => b.version - a.version);
  }

  async upsert(dto: UpsertConfigDto, actorId: string, meta: RequestMeta = {}) {
    const scope = dto.scope ?? 'GLOBAL';
    const orgId: string | null =
      scope === 'ORGANIZATION' ? (dto.orgId ?? null) : null;

    if (scope === 'ORGANIZATION' && !orgId) {
      throw new BadRequestException(
        'orgId is required when scope is ORGANIZATION',
      );
    }

    const existing = await this.prisma.db.orm.public.SystemConfig.where({
      key: dto.key,
      scope,
      orgId,
    }).first();

    const nextVersion = existing ? existing.version + 1 : 1;

    const record = existing
      ? await this.prisma.db.orm.public.SystemConfig.where({
          id: existing.id,
        }).updateFirst({
          category: dto.category,
          value: dto.value as never,
          description: dto.description ?? existing.description ?? null,
          isActive: dto.isActive ?? existing.isActive,
          version: nextVersion,
        })
      : await this.prisma.db.orm.public.SystemConfig.create({
          key: dto.key,
          scope,
          orgId,
          category: dto.category,
          value: dto.value as never,
          description: dto.description ?? null,
          isActive: dto.isActive ?? true,
          version: nextVersion,
        });

    if (!record) {
      throw new NotFoundException('Failed to persist configuration');
    }

    await this.prisma.db.orm.public.SystemConfigVersion.create({
      configId: record.id,
      version: nextVersion,
      value: dto.value as never,
      changedBy: actorId,
      reason: dto.reason ?? null,
    });

    await this.syncToRedisAndPublish(record);

    await this.auditLogs.record({
      adminId: actorId,
      action: existing ? 'CONFIG_UPDATED' : 'CONFIG_CREATED',
      targetType: 'system_config',
      targetId: record.id,
      reason: dto.reason,
      beforeState: existing,
      afterState: record,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return record;
  }

  async rollback(
    configId: string,
    dto: RollbackConfigDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const config = await this.prisma.db.orm.public.SystemConfig.where({
      id: configId,
    }).first();

    if (!config) {
      throw new NotFoundException('Configuration entry not found');
    }

    const targetVersion =
      await this.prisma.db.orm.public.SystemConfigVersion.where({
        configId,
        version: dto.version,
      }).first();

    if (!targetVersion) {
      throw new NotFoundException(
        `Version ${dto.version} not found for configuration ${config.key}`,
      );
    }

    const nextVersion = config.version + 1;

    const updated = await this.prisma.db.orm.public.SystemConfig.where({
      id: configId,
    }).updateFirst({
      value: targetVersion.value as never,
      version: nextVersion,
    });

    if (!updated) {
      throw new NotFoundException('Configuration entry not found');
    }

    await this.prisma.db.orm.public.SystemConfigVersion.create({
      configId,
      version: nextVersion,
      value: targetVersion.value as never,
      changedBy: actorId,
      reason: dto.reason ?? `Rollback to version ${dto.version}`,
    });

    await this.syncToRedisAndPublish(updated);

    await this.auditLogs.record({
      adminId: actorId,
      action: 'CONFIG_ROLLED_BACK',
      targetType: 'system_config',
      targetId: configId,
      reason: dto.reason ?? `Rollback to version ${dto.version}`,
      beforeState: config,
      afterState: updated,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  async getPublicClientConfig(orgId?: string) {
    const cacheKey = orgId
      ? `${REDIS_KEYS.PUBLIC_CLIENT_CONFIG}:${orgId}`
      : REDIS_KEYS.PUBLIC_CLIENT_CONFIG;

    try {
      const cached = await this.redis.getJson<Record<string, unknown>>(cacheKey);
      if (cached) {
        return cached;
      }
    } catch {
      // Fall through to DB if Redis is temporarily unavailable
    }

    const [maintenanceConfigs, featureFlags, banners, releasePolicy] =
      await Promise.all([
        this.prisma.db.orm.public.SystemConfig.where({
          scope: 'GLOBAL',
          category: 'MAINTENANCE',
          isActive: true,
        }).all(),
        this.featureFlags.getPublicFlags(orgId),
        this.frontendConfig.listActiveBanners(orgId),
        this.frontendConfig.getReleasePolicy('ng-web'),
      ]);

    const maintenanceMap = new Map(
      maintenanceConfigs.map((item) => [item.key, item.value]),
    );

    const payload = {
      generatedAt: new Date().toISOString(),
      maintenance: {
        enabled: Boolean(maintenanceMap.get('maintenance.enabled') ?? false),
        message:
          (maintenanceMap.get('maintenance.message') as string | undefined) ??
          null,
      },
      featureFlags,
      banners: banners.map((banner) => ({
        id: banner.id,
        title: banner.title,
        message: banner.message,
        severity: banner.severity,
        dismissible: banner.dismissible,
        startsAt: banner.startsAt,
        endsAt: banner.endsAt,
      })),
      releasePolicy: releasePolicy
        ? {
            platform: releasePolicy.platform,
            minVersion: releasePolicy.minVersion,
            latestVersion: releasePolicy.latestVersion,
            forceUpdate: releasePolicy.forceUpdate,
            maintenanceMsg: releasePolicy.maintenanceMsg,
          }
        : null,
    };

    try {
      await this.redis.setJson(
        cacheKey,
        payload,
        PUBLIC_CLIENT_CONFIG_TTL_SECONDS,
      );
    } catch (error) {
      this.logger.warn(
        `Failed to cache public client config: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return payload;
  }

  private async syncToRedisAndPublish(record: {
    key: string;
    scope: 'GLOBAL' | 'ORGANIZATION';
    orgId: string | null;
    version: number;
  }): Promise<void> {
    try {
      const redisKey =
        record.scope === 'ORGANIZATION' && record.orgId
          ? REDIS_KEYS.CONFIG_ORG(record.orgId)
          : REDIS_KEYS.CONFIG_GLOBAL;

      const entries = await this.prisma.db.orm.public.SystemConfig.where({
        scope: record.scope,
        orgId: record.orgId,
        isActive: true,
      }).all();

      const map: Record<string, unknown> = {};
      for (const entry of entries) {
        map[entry.key] = entry.value;
      }

      await this.redis.setJson(redisKey, map);
      await this.redis.ensureConnected();
      await this.redis.client.del(REDIS_KEYS.PUBLIC_CLIENT_CONFIG);
      await this.redis.publish(REDIS_CHANNELS.CONFIG_UPDATED, {
        scope: record.scope,
        orgId: record.orgId,
        key: record.key,
        version: record.version,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.warn(
        `Failed to sync config "${record.key}" to Redis: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
