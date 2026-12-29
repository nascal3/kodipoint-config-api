import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import {
  ADMIN_ROLE_PERMISSIONS,
  type AdminRole,
} from '../common/constants/permissions.js';
import type { GoogleAdminProfile } from '../common/types/authenticated-admin.type.js';
import { DatabaseService } from '../database/database.service.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RefreshTokenDto } from './dto/refresh-token.dto.js';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

const REFRESH_TTL_DAYS = 7;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async login(dto: LoginDto, meta: RequestMeta = {}) {
    const email = dto.email.trim().toLowerCase();

    const admin = await this.prisma.db.orm.public.AdminUser.where({
      email,
    }).first();

    if (!admin || !admin.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (admin.status !== 'ACTIVE') {
      throw new ForbiddenException(`Admin account is ${admin.status}`);
    }

    const passwordValid = await argon2.verify(admin.passwordHash, dto.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.prisma.db.orm.public.AdminUser.where({ id: admin.id }).updateFirst({
      lastLoginAt: new Date() as never,
    });

    const tokens = await this.issueTokenPair(admin, meta);

    await this.auditLogs.record({
      adminId: admin.id,
      action: 'ADMIN_LOGIN',
      targetType: 'admin_user',
      targetId: admin.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      ...tokens,
      admin: this.sanitizeAdmin(admin),
    };
  }

  async loginWithGoogle(profile: GoogleAdminProfile, meta: RequestMeta = {}) {
    const email = profile.email.trim().toLowerCase();
    this.assertDomainAllowed(email);

    const existingOAuth =
      await this.prisma.db.orm.public.AdminOAuthAccount.where({
        provider: 'google',
        providerAccountId: profile.googleId,
      }).first();

    let admin = existingOAuth
      ? await this.prisma.db.orm.public.AdminUser.where({
          id: existingOAuth.adminId,
        }).first()
      : null;

    let linkedNow = false;

    if (!admin) {
      admin = await this.prisma.db.orm.public.AdminUser.where({
        email,
      }).first();

      if (!admin) {
        this.logger.warn(
          `Rejected uninvited Google OAuth admin login attempt for ${email}`,
        );
        throw new ForbiddenException(
          'This Google account is not registered as a Kodipoint dashboard admin',
        );
      }

      if (admin.status !== 'ACTIVE') {
        await this.auditLogs.record({
          adminId: admin.id,
          action: 'ADMIN_OAUTH_REJECTED',
          targetType: 'admin_user',
          targetId: admin.id,
          reason: `Account status is ${admin.status}`,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        throw new ForbiddenException(`Admin account is ${admin.status}`);
      }

      await this.prisma.db.orm.public.AdminOAuthAccount.create({
        adminId: admin.id,
        provider: 'google',
        providerAccountId: profile.googleId,
        email,
      });
      linkedNow = true;
    }

    if (admin.status !== 'ACTIVE') {
      await this.auditLogs.record({
        adminId: admin.id,
        action: 'ADMIN_OAUTH_REJECTED',
        targetType: 'admin_user',
        targetId: admin.id,
        reason: `Account status is ${admin.status}`,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new ForbiddenException(`Admin account is ${admin.status}`);
    }

    await this.prisma.db.orm.public.AdminUser.where({ id: admin.id }).updateFirst({
      lastLoginAt: new Date() as never,
    });

    const tokens = await this.issueTokenPair(admin, meta);

    await this.auditLogs.record({
      adminId: admin.id,
      action: linkedNow ? 'ADMIN_OAUTH_LINKED' : 'ADMIN_OAUTH_LOGIN',
      targetType: 'admin_user',
      targetId: admin.id,
      afterState: { provider: 'google', email },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      ...tokens,
      admin: this.sanitizeAdmin(admin),
    };
  }

  async refresh(dto: RefreshTokenDto, meta: RequestMeta = {}) {
    const tokenHash = hashToken(dto.refreshToken);

    const session = await this.prisma.db.orm.public.AdminSession.where({
      refreshTokenHash: tokenHash,
    }).first();

    if (!session || session.revokedAt) {
      throw new UnauthorizedException('Invalid or revoked refresh token');
    }

    const expiresAt = new Date(String(session.expiresAt));
    if (expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    const admin = await this.prisma.db.orm.public.AdminUser.where({
      id: session.adminId,
    }).first();

    if (!admin || admin.status !== 'ACTIVE') {
      throw new UnauthorizedException('Admin account is inactive or missing');
    }

    await this.prisma.db.orm.public.AdminSession.where({
      id: session.id,
    }).updateFirst({
      revokedAt: new Date() as never,
    });

    const tokens = await this.issueTokenPair(admin, meta);

    return {
      ...tokens,
      admin: this.sanitizeAdmin(admin),
    };
  }

  async logout(refreshToken: string, adminId: string, meta: RequestMeta = {}) {
    const tokenHash = hashToken(refreshToken);

    await this.prisma.db.orm.public.AdminSession.where({
      refreshTokenHash: tokenHash,
      adminId,
    }).updateFirst({
      revokedAt: new Date() as never,
    });

    await this.auditLogs.record({
      adminId,
      action: 'ADMIN_LOGOUT',
      targetType: 'admin_user',
      targetId: adminId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { message: 'Logged out successfully' };
  }

  async changePassword(
    adminId: string,
    dto: ChangePasswordDto,
    meta: RequestMeta = {},
  ) {
    const admin = await this.prisma.db.orm.public.AdminUser.where({
      id: adminId,
    }).first();

    if (!admin) {
      throw new UnauthorizedException('Admin not found');
    }

    if (admin.passwordHash) {
      if (!dto.currentPassword) {
        throw new BadRequestException('Current password is required');
      }
      const valid = await argon2.verify(
        admin.passwordHash,
        dto.currentPassword,
      );
      if (!valid) {
        throw new UnauthorizedException('Current password is incorrect');
      }
    }

    const passwordHash = await argon2.hash(dto.newPassword);

    await this.prisma.db.orm.public.AdminUser.where({ id: adminId }).updateFirst({
      passwordHash,
      passwordUpdatedAt: new Date() as never,
    });

    await this.auditLogs.record({
      adminId,
      action: 'ADMIN_PASSWORD_CHANGED',
      targetType: 'admin_user',
      targetId: adminId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return { message: 'Password updated successfully' };
  }

  private assertDomainAllowed(email: string): void {
    const raw =
      this.configService.get<string>('ADMIN_GOOGLE_ALLOWED_DOMAINS') ?? '';
    const allowedDomains = raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);

    if (allowedDomains.length === 0) {
      return;
    }

    const domain = email.split('@')[1]?.toLowerCase() ?? '';
    if (!allowedDomains.includes(domain)) {
      throw new ForbiddenException(
        `Google domain "${domain}" is not permitted for dashboard admin access`,
      );
    }
  }

  private async issueTokenPair(
    admin: { id: string; email: string; role: string },
    meta: RequestMeta,
  ) {
    const accessToken = await this.jwtService.signAsync({
      sub: admin.id,
      email: admin.email,
      role: admin.role,
    });

    const refreshToken = randomBytes(48).toString('hex');
    const expiresAt = new Date(
      Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    await this.prisma.db.orm.public.AdminSession.create({
      adminId: admin.id,
      refreshTokenHash: hashToken(refreshToken),
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ipAddress ?? null,
      expiresAt: expiresAt as never,
      revokedAt: null,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN') ?? '15m',
    };
  }

  sanitizeAdmin(admin: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    status: string;
    lastLoginAt?: unknown;
    createdAt?: unknown;
    updatedAt?: unknown;
  }) {
    const role = admin.role as AdminRole;
    return {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      role,
      status: admin.status,
      permissions: ADMIN_ROLE_PERMISSIONS[role] ?? [],
      lastLoginAt: admin.lastLoginAt ?? null,
      createdAt: admin.createdAt ?? null,
      updatedAt: admin.updatedAt ?? null,
    };
  }
}
