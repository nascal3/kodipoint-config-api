import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { REDIS_KEYS } from '../common/constants/redis-channels.js';
import { DatabaseService } from '../database/database.service.js';
import { RedisService } from '../redis/redis.service.js';
import type { CreateBannerDto } from './dto/create-banner.dto.js';
import type { UpdateBannerDto } from './dto/update-banner.dto.js';
import type { UpsertReleasePolicyDto } from './dto/upsert-release-policy.dto.js';

@Injectable()
export class FrontendConfigService {
  private readonly logger = new Logger(FrontendConfigService.name);

  constructor(
    private readonly prisma: DatabaseService,
    private readonly redis: RedisService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async createBanner(
    dto: CreateBannerDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const created = await this.prisma.db.orm.public.FrontendBanner.create({
      title: dto.title.trim(),
      message: dto.message.trim(),
      severity: dto.severity ?? 'INFO',
      dismissible: dto.dismissible ?? true,
      isActive: dto.isActive ?? true,
      startsAt: dto.startsAt ? (new Date(dto.startsAt) as never) : null,
      endsAt: dto.endsAt ? (new Date(dto.endsAt) as never) : null,
      targetOrgId: dto.targetOrgId ?? null,
    });

    await this.invalidatePublicClientConfigCache();

    await this.auditLogs.record({
      adminId: actorId,
      action: 'FRONTEND_BANNER_CREATED',
      targetType: 'frontend_banner',
      targetId: created.id,
      afterState: created,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return created;
  }

  async listBanners() {
    return this.prisma.db.orm.public.FrontendBanner.all();
  }

  async listActiveBanners(orgId?: string) {
    const now = Date.now();
    const banners = await this.prisma.db.orm.public.FrontendBanner.where({
      isActive: true,
    }).all();

    return banners.filter((banner) => {
      if (banner.targetOrgId && banner.targetOrgId !== orgId) {
        return false;
      }
      if (banner.startsAt && new Date(String(banner.startsAt)).getTime() > now) {
        return false;
      }
      if (banner.endsAt && new Date(String(banner.endsAt)).getTime() < now) {
        return false;
      }
      return true;
    });
  }

  async updateBanner(
    id: string,
    dto: UpdateBannerDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const existing = await this.prisma.db.orm.public.FrontendBanner.where({
      id,
    }).first();

    if (!existing) {
      throw new NotFoundException('Banner not found');
    }

    const data: Record<string, unknown> = {};
    if (dto.title !== undefined) {
      data['title'] = dto.title.trim();
    }
    if (dto.message !== undefined) {
      data['message'] = dto.message.trim();
    }
    if (dto.severity !== undefined) {
      data['severity'] = dto.severity;
    }
    if (dto.dismissible !== undefined) {
      data['dismissible'] = dto.dismissible;
    }
    if (dto.isActive !== undefined) {
      data['isActive'] = dto.isActive;
    }
    if (dto.startsAt !== undefined) {
      data['startsAt'] = new Date(dto.startsAt);
    }
    if (dto.endsAt !== undefined) {
      data['endsAt'] = new Date(dto.endsAt);
    }
    if (dto.targetOrgId !== undefined) {
      data['targetOrgId'] = dto.targetOrgId;
    }

    const updated = await this.prisma.db.orm.public.FrontendBanner.where({
      id,
    }).updateFirst(data as never);

    await this.invalidatePublicClientConfigCache();

    await this.auditLogs.record({
      adminId: actorId,
      action: 'FRONTEND_BANNER_UPDATED',
      targetType: 'frontend_banner',
      targetId: id,
      beforeState: existing,
      afterState: updated,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }

  async listReleasePolicies() {
    return this.prisma.db.orm.public.FrontendReleasePolicy.all();
  }

  async getReleasePolicy(platform = 'ng-web') {
    return this.prisma.db.orm.public.FrontendReleasePolicy.where({
      platform,
    }).first();
  }

  async upsertReleasePolicy(
    dto: UpsertReleasePolicyDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const existing =
      await this.prisma.db.orm.public.FrontendReleasePolicy.where({
        platform: dto.platform,
      }).first();

    const policy = existing
      ? await this.prisma.db.orm.public.FrontendReleasePolicy.where({
          id: existing.id,
        }).updateFirst({
          minVersion: dto.minVersion,
          latestVersion: dto.latestVersion,
          forceUpdate: dto.forceUpdate ?? false,
          maintenanceMsg: dto.maintenanceMsg ?? null,
        })
      : await this.prisma.db.orm.public.FrontendReleasePolicy.create({
          platform: dto.platform,
          minVersion: dto.minVersion,
          latestVersion: dto.latestVersion,
          forceUpdate: dto.forceUpdate ?? false,
          maintenanceMsg: dto.maintenanceMsg ?? null,
        });

    await this.invalidatePublicClientConfigCache();

    await this.auditLogs.record({
      adminId: actorId,
      action: 'FRONTEND_RELEASE_POLICY_UPDATED',
      targetType: 'frontend_release_policy',
      targetId: dto.platform,
      beforeState: existing,
      afterState: policy,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return policy;
  }

  private async invalidatePublicClientConfigCache(): Promise<void> {
    try {
      await this.redis.ensureConnected();
      await this.redis.client.del(REDIS_KEYS.PUBLIC_CLIENT_CONFIG);
    } catch (error) {
      this.logger.warn(
        `Failed to invalidate public client config cache: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
