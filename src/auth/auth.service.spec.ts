import { ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../database/database.service.js', () => ({
  DatabaseService: class DatabaseService {},
}));

import type { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import type { DatabaseService } from '../database/database.service.js';
import { AuthService } from './auth.service.js';

function createMocks(options: {
  allowedDomains?: string;
  oauthAccount?: Record<string, unknown> | null;
  adminUser?: Record<string, unknown> | null;
}) {
  const oauthCreate = vi.fn().mockResolvedValue({ id: 'oauth-1' });
  const adminUpdate = vi.fn().mockResolvedValue({});
  const sessionCreate = vi.fn().mockResolvedValue({ id: 'session-1' });

  const prisma = {
    db: {
      orm: {
        public: {
          AdminOAuthAccount: {
            where: vi.fn().mockReturnValue({
              first: vi.fn().mockResolvedValue(options.oauthAccount ?? null),
            }),
            create: oauthCreate,
          },
          AdminUser: {
            where: vi.fn().mockReturnValue({
              first: vi.fn().mockResolvedValue(options.adminUser ?? null),
              updateFirst: adminUpdate,
            }),
          },
          AdminSession: {
            create: sessionCreate,
          },
        },
      },
    },
  } as unknown as DatabaseService;

  const jwtService = {
    signAsync: vi.fn().mockResolvedValue('signed-jwt'),
  } as unknown as JwtService;

  const configService = {
    get: vi.fn((key: string) => {
      if (key === 'ADMIN_GOOGLE_ALLOWED_DOMAINS') {
        return options.allowedDomains ?? '';
      }
      if (key === 'JWT_EXPIRES_IN') {
        return '15m';
      }
      return undefined;
    }),
  } as unknown as ConfigService;

  const recordAudit = vi.fn().mockResolvedValue(undefined);
  const auditLogs = {
    record: recordAudit,
  } as unknown as AuditLogsService;

  const service = new AuthService(prisma, jwtService, configService, auditLogs);

  return { service, oauthCreate, adminUpdate, sessionCreate, recordAudit };
}

describe('AuthService.loginWithGoogle', () => {
  const profile = {
    googleId: 'google-123',
    email: 'ops@kodipoint.com',
    firstName: 'Ops',
    lastName: 'Admin',
  };

  it('links and logs in a pre-registered ACTIVE admin', async () => {
    const { service, oauthCreate, sessionCreate, recordAudit } = createMocks({
      allowedDomains: 'kodipoint.com',
      oauthAccount: null,
      adminUser: {
        id: 'admin-1',
        email: 'ops@kodipoint.com',
        firstName: 'Ops',
        lastName: 'Admin',
        role: 'OPS',
        status: 'ACTIVE',
      },
    });

    const result = await service.loginWithGoogle(profile);

    expect(result.accessToken).toBe('signed-jwt');
    expect(result.refreshToken).toBeTruthy();
    expect(result.admin.email).toBe('ops@kodipoint.com');
    expect(oauthCreate).toHaveBeenCalledTimes(1);
    expect(sessionCreate).toHaveBeenCalledTimes(1);
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ADMIN_OAUTH_LINKED' }),
    );
  });

  it('rejects uninvited Google accounts', async () => {
    const { service, oauthCreate } = createMocks({
      allowedDomains: '',
      oauthAccount: null,
      adminUser: null,
    });

    await expect(service.loginWithGoogle(profile)).rejects.toThrow(
      ForbiddenException,
    );
    expect(oauthCreate).not.toHaveBeenCalled();
  });

  it('rejects disallowed Google domains before DB lookup', async () => {
    const { service } = createMocks({
      allowedDomains: 'allowed.example',
      oauthAccount: null,
      adminUser: {
        id: 'admin-1',
        email: 'ops@kodipoint.com',
        role: 'OPS',
        status: 'ACTIVE',
      },
    });

    await expect(service.loginWithGoogle(profile)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects SUSPENDED admins even when Google account is linked', async () => {
    const { service, recordAudit } = createMocks({
      oauthAccount: { id: 'oauth-1', adminId: 'admin-1' },
      adminUser: {
        id: 'admin-1',
        email: 'ops@kodipoint.com',
        firstName: 'Ops',
        lastName: 'Admin',
        role: 'OPS',
        status: 'SUSPENDED',
      },
    });

    await expect(service.loginWithGoogle(profile)).rejects.toThrow(
      ForbiddenException,
    );
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ADMIN_OAUTH_REJECTED' }),
    );
  });
});
