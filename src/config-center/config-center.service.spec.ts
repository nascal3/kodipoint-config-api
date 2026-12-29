import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../database/database.service.js', () => ({
  DatabaseService: class DatabaseService {},
}));

import type { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import type { DatabaseService } from '../database/database.service.js';
import type { FeatureFlagsService } from '../feature-flags/feature-flags.service.js';
import type { FrontendConfigService } from '../frontend-config/frontend-config.service.js';
import type { RedisService } from '../redis/redis.service.js';
import {
  REDIS_CHANNELS,
  REDIS_KEYS,
} from '../common/constants/redis-channels.js';
import { ConfigCenterService } from './config-center.service.js';

function createMocks(options?: {
  existingConfig?: Record<string, unknown> | null;
  targetVersion?: Record<string, unknown> | null;
}) {
  const versionCreate = vi.fn().mockResolvedValue({ id: 'ver-1' });
  const configCreate = vi.fn().mockImplementation((data: Record<string, unknown>) =>
    Promise.resolve({ id: 'cfg-1', ...data }),
  );
  const configUpdateFirst = vi
    .fn()
    .mockImplementation((data: Record<string, unknown>) =>
      Promise.resolve({ id: 'cfg-1', key: 'comms.sms.provider', scope: 'GLOBAL', orgId: null, ...data }),
    );

  const prisma = {
    db: {
      orm: {
        public: {
          SystemConfig: {
            where: vi.fn().mockReturnValue({
              first: vi.fn().mockResolvedValue(options?.existingConfig ?? null),
              all: vi.fn().mockResolvedValue([
                { key: 'comms.sms.provider', value: 'africas_talking' },
              ]),
              updateFirst: configUpdateFirst,
            }),
            create: configCreate,
          },
          SystemConfigVersion: {
            where: vi.fn().mockReturnValue({
              first: vi.fn().mockResolvedValue(options?.targetVersion ?? null),
              all: vi.fn().mockResolvedValue([]),
            }),
            create: versionCreate,
          },
        },
      },
    },
  } as unknown as DatabaseService;

  const setJson = vi.fn().mockResolvedValue(undefined);
  const publish = vi.fn().mockResolvedValue(1);
  const del = vi.fn().mockResolvedValue(1);
  const redis = {
    getJson: vi.fn().mockResolvedValue(null),
    setJson,
    publish,
    ensureConnected: vi.fn().mockResolvedValue(undefined),
    client: { del },
  } as unknown as RedisService;

  const recordAudit = vi.fn().mockResolvedValue(undefined);
  const auditLogs = { record: recordAudit } as unknown as AuditLogsService;

  const featureFlags = {
    getPublicFlags: vi.fn().mockResolvedValue({ 'invoices.bulk_send': true }),
  } as unknown as FeatureFlagsService;

  const frontendConfig = {
    listActiveBanners: vi.fn().mockResolvedValue([]),
    getReleasePolicy: vi.fn().mockResolvedValue(null),
  } as unknown as FrontendConfigService;

  const service = new ConfigCenterService(
    prisma,
    redis,
    auditLogs,
    featureFlags,
    frontendConfig,
  );

  return { service, versionCreate, configCreate, configUpdateFirst, setJson, publish, del, recordAudit };
}

describe('ConfigCenterService', () => {
  it('creates version 1, syncs Redis, publishes update, and audits', async () => {
    const { service, versionCreate, setJson, publish, del, recordAudit } = createMocks({
      existingConfig: null,
    });

    const result = await service.upsert(
      {
        key: 'comms.sms.provider',
        category: 'COMMS_SMS',
        scope: 'GLOBAL',
        value: 'africas_talking',
        reason: 'Initial config',
      },
      'admin-1',
    );

    expect(result.version).toBe(1);
    expect(versionCreate).toHaveBeenCalledWith(
      expect.objectContaining({ version: 1, changedBy: 'admin-1' }),
    );
    expect(setJson).toHaveBeenCalledWith(
      REDIS_KEYS.CONFIG_GLOBAL,
      expect.objectContaining({ 'comms.sms.provider': 'africas_talking' }),
    );
    expect(del).toHaveBeenCalledWith(REDIS_KEYS.PUBLIC_CLIENT_CONFIG);
    expect(publish).toHaveBeenCalledWith(
      REDIS_CHANNELS.CONFIG_UPDATED,
      expect.objectContaining({ key: 'comms.sms.provider', version: 1 }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CONFIG_CREATED' }),
    );
  });

  it('requires orgId when scope is ORGANIZATION', async () => {
    const { service } = createMocks();

    await expect(
      service.upsert(
        {
          key: 'comms.sms.enabled',
          category: 'COMMS_SMS',
          scope: 'ORGANIZATION',
          value: false,
        },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rolls back to a previous version and increments version number', async () => {
    const { service, versionCreate, publish, recordAudit } = createMocks({
      existingConfig: {
        id: 'cfg-1',
        key: 'comms.sms.provider',
        scope: 'GLOBAL',
        orgId: null,
        version: 3,
        value: 'disabled',
      },
      targetVersion: {
        id: 'ver-1',
        configId: 'cfg-1',
        version: 1,
        value: 'africas_talking',
      },
    });

    const result = await service.rollback('cfg-1', { version: 1 }, 'admin-1');

    expect(result.version).toBe(4);
    expect(versionCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        version: 4,
        value: 'africas_talking',
      }),
    );
    expect(publish).toHaveBeenCalledWith(
      REDIS_CHANNELS.CONFIG_UPDATED,
      expect.objectContaining({ version: 4 }),
    );
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'CONFIG_ROLLED_BACK' }),
    );
  });

  it('throws NotFoundException when rolling back to missing version', async () => {
    const { service } = createMocks({
      existingConfig: { id: 'cfg-1', key: 'comms.sms.provider', version: 2 },
      targetVersion: null,
    });

    await expect(
      service.rollback('cfg-1', { version: 99 }, 'admin-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
