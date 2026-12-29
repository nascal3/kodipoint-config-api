import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import {
  ADMIN_ROLE_PERMISSIONS,
  type AdminRole,
} from '../../common/constants/permissions.js';
import type { AuthenticatedAdmin } from '../../common/types/authenticated-admin.type.js';
import { DatabaseService } from '../../database/database.service.js';

export interface AdminJwtPayload {
  sub: string;
  email: string;
  role: AdminRole;
}

@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor(
    configService: ConfigService,
    private readonly prisma: DatabaseService,
  ) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET is not configured');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: AdminJwtPayload): Promise<AuthenticatedAdmin> {
    const admin = await this.prisma.db.orm.public.AdminUser.where({
      id: payload.sub,
    }).first();

    if (!admin || admin.status !== 'ACTIVE') {
      throw new UnauthorizedException('Admin account is inactive or missing');
    }

    const role = admin.role as AdminRole;

    return {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      role,
      status: admin.status,
      permissions: ADMIN_ROLE_PERMISSIONS[role] ?? [],
    };
  }
}
