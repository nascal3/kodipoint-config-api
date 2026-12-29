import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import {
  REDIS_CHANNELS,
  REDIS_KEYS,
} from '../common/constants/redis-channels.js';
import { DatabaseService } from '../database/database.service.js';
import { RedisService } from '../redis/redis.service.js';
import type { CreateFeatureFlagDto } from './dto/create-feature-flag.dto.js';
import type { UpdateFeatureFlagDto } from './dto/update-feature-flag.dto.js';
import type { UpsertFlagOverrideDto } from './dto/upsert-flag-override.dto.js';

@Injectable()
export class FeatureFlagsService {
  private readonly logger = new Logger(FeatureFlagsService.name);

  constructor(
    private readonly prisma: DatabaseService,
    private readonly redis: RedisService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async create(
    dto: CreateFeatureFlagDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const existing = await this.prisma.db.orm.public.FeatureFlag.where({
      key: dto.key,
    }).first();

    if (existing) {
      throw new ConflictException(`Feature flag "${dto.key}" already exists`);
    }

    const created = await this.prisma.db.orm.public.FeatureFlag.create({
      key: dto.key,
      name: dto.name.trim(),
      description: dto.description?.trim() ?? null,
      enabledGlobally: dto.enabledGlobally ?? false,
      frontendExposed: dto.frontendExposed ?? false,
    });

    await this.syncGlobalFlagsToRedis();
    await this.publishFlagUpdate({
      key: created.key,
      enabled: created.enabledGlobally,
    });

    await this.auditLogs.record({
      adminId: actorId,
      action: 'FEATURE_FLAG_CREATED',
      targetType: 'feature_flag',
      targetId: created.id,
      afterState: created,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return created;
  }

  async findAll() {
    const [flags, overrides] = await Promise.all([
      this.prisma.db.orm.public.FeatureFlag.all(),
      this.prisma.db.orm.public.FeatureFlagOverride.all(),
    ]);

    return flags.map((flag) => ({
      ...flag,
      overrides: overrides.filter((override) => override.flagId === flag.id),
    }));
  }

  async update(
    key: string,
    dto: UpdateFeatureFlagDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const existing = await this.prisma.db.orm.public.FeatureFlag.where({
      key,
    }).first();

    if (!existing) {
      throw new NotFoundException(`Feature flag "${key}" not found`);
    }

    const data: Record<string, unknown> = {};
    if (dto.name !== undefined) {
      data['name'] = dto.name.trim();
    }
    if (dto.description !== undefined) {
      data['description'] = dto.description.trim();
    }
    if (dto.enabledGlobally !== undefined) {
      data['enabledGlobally'] = dto.enabledGlobally;
    }
    if (dto.frontendExposed !== undefined) {
      data['frontendExposed'] = dto.frontendExposed;
    }

    const updated = await this.prisma.db.orm.public.FeatureFlag.where({
      id: existing.id,
    }).updateFirst(data as never);

    if (!updated) {
      throw new NotFoundException(`Feature flag "${key}" not found`);
    }

    await this.syncGlobalFlagsToRedis();
    await this.publishFlagUpdate({
      key: updated.key,
      enabled: updated.enabledGlobally,
    });

    await this.auditLogs.record({
      adminId: actorId,
      action: 'FEATURE_FLAG_UPDATED',
      targetType: 'feature_flag',
      targetId: existing.id,
      reason: dto.reason,
      beforeState: existing,
      afterState: updated,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  async upsertOverride(
    key: string,
    dto: UpsertFlagOverrideDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const flag = await this.prisma.db.orm.public.FeatureFlag.where({
      key,
    }).first();

    if (!flag) {
      throw new NotFoundException(`Feature flag "${key}" not found`);
    }

    const existing = await this.prisma.db.orm.public.FeatureFlagOverride.where({
      flagId: flag.id,
      orgId: dto.orgId,
    }).first();

    const override = existing
      ? await this.prisma.db.orm.public.FeatureFlagOverride.where({
          id: existing.id,
        }).updateFirst({
          enabled: dto.enabled,
          reason: dto.reason ?? null,
        })
      : await this.prisma.db.orm.public.FeatureFlagOverride.create({
          flagId: flag.id,
          orgId: dto.orgId,
          enabled: dto.enabled,
          reason: dto.reason ?? null,
        });

    await this.syncOrgFlagsToRedis(dto.orgId);
    await this.publishFlagUpdate({
      key: flag.key,
      orgId: dto.orgId,
      enabled: dto.enabled,
    });

    await this.auditLogs.record({
      adminId: actorId,
      action: 'FEATURE_FLAG_OVERRIDE_SET',
      targetType: 'feature_flag_override',
      targetId: `${flag.key}:${dto.orgId}`,
      reason: dto.reason,
      beforeState: existing,
      afterState: override,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return override;
  }

  async getPublicFlags(orgId?: string): Promise<Record<string, boolean>> {
    const flags = await this.prisma.db.orm.public.FeatureFlag.where({
      frontendExposed: true,
    }).all();

    const resolved: Record<string, boolean> = {};
    for (const flag of flags) {
      resolved[flag.key] = flag.enabledGlobally;
    }

    if (orgId) {
      const overrides =
        await this.prisma.db.orm.public.FeatureFlagOverride.where({
          orgId,
        }).all();
      const flagById = new Map(flags.map((flag) => [flag.id, flag.key]));
      for (const override of overrides) {
        const key = flagById.get(override.flagId);
        if (key) {
          resolved[key] = override.enabled;
        }
      }
    }

    return resolved;
  }

  private async syncGlobalFlagsToRedis(): Promise<void> {
    try {
      const flags = await this.prisma.db.orm.public.FeatureFlag.all();
      const map: Record<string, boolean> = {};
      for (const flag of flags) {
        map[flag.key] = flag.enabledGlobally;
      }
      await this.redis.setJson(REDIS_KEYS.FLAGS_GLOBAL, map);
      await this.redis.ensureConnected();
      await this.redis.client.del(REDIS_KEYS.PUBLIC_CLIENT_CONFIG);
    } catch (error) {
      this.logger.warn(
        `Failed to sync global feature flags to Redis: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async syncOrgFlagsToRedis(orgId: string): Promise<void> {
    try {
      const [flags, overrides] = await Promise.all([
        this.prisma.db.orm.public.FeatureFlag.all(),
        this.prisma.db.orm.public.FeatureFlagOverride.where({ orgId }).all(),
      ]);
      const flagById = new Map(flags.map((flag) => [flag.id, flag.key]));
      const map: Record<string, boolean> = {};
      for (const override of overrides) {
        const key = flagById.get(override.flagId);
        if (key) {
          map[key] = override.enabled;
        }
      }
      await this.redis.setJson(REDIS_KEYS.FLAGS_ORG(orgId), map);
    } catch (error) {
      this.logger.warn(
        `Failed to sync org feature flags (${orgId}) to Redis: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async publishFlagUpdate(payload: {
    key: string;
    orgId?: string;
    enabled: boolean;
  }): Promise<void> {
    try {
      await this.redis.publish(REDIS_CHANNELS.FLAGS_UPDATED, {
        ...payload,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.warn(
        `Failed to publish feature flag update: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
