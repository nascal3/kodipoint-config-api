import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import { AuthService, type RequestMeta } from '../auth/auth.service.js';
import { DatabaseService } from '../database/database.service.js';
import type { CreateAdminDto } from './dto/create-admin.dto.js';
import type { UpdateAdminDto } from './dto/update-admin.dto.js';

@Injectable()
export class AdminsService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly authService: AuthService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async create(dto: CreateAdminDto, actorId: string, meta: RequestMeta = {}) {
    const email = dto.email.trim().toLowerCase();

    const existing = await this.prisma.db.orm.public.AdminUser.where({
      email,
    }).first();

    if (existing) {
      throw new ConflictException(`Admin with email ${email} already exists`);
    }

    const passwordHash = dto.password ? await argon2.hash(dto.password) : null;

    const created = await this.prisma.db.orm.public.AdminUser.create({
      email,
      passwordHash,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      role: dto.role,
      status: 'ACTIVE',
      lastLoginAt: null,
      passwordUpdatedAt: passwordHash ? (new Date() as never) : null,
    });

    const sanitized = this.authService.sanitizeAdmin(created);

    await this.auditLogs.record({
      adminId: actorId,
      action: 'ADMIN_CREATED',
      targetType: 'admin_user',
      targetId: created.id,
      afterState: sanitized,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return sanitized;
  }

  async findAll() {
    const admins = await this.prisma.db.orm.public.AdminUser.all();
    return admins.map((admin) => this.authService.sanitizeAdmin(admin));
  }

  async findOne(id: string) {
    const admin = await this.prisma.db.orm.public.AdminUser.where({
      id,
    }).first();

    if (!admin) {
      throw new NotFoundException('Admin user not found');
    }

    return this.authService.sanitizeAdmin(admin);
  }

  async update(
    id: string,
    dto: UpdateAdminDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const existing = await this.prisma.db.orm.public.AdminUser.where({
      id,
    }).first();

    if (!existing) {
      throw new NotFoundException('Admin user not found');
    }

    const beforeState = this.authService.sanitizeAdmin(existing);

    const data: Record<string, unknown> = {};
    if (dto.firstName !== undefined) {
      data['firstName'] = dto.firstName.trim();
    }
    if (dto.lastName !== undefined) {
      data['lastName'] = dto.lastName.trim();
    }
    if (dto.role !== undefined) {
      data['role'] = dto.role;
    }
    if (dto.status !== undefined) {
      data['status'] = dto.status;
    }

    const updated = await this.prisma.db.orm.public.AdminUser.where({
      id,
    }).updateFirst(data as never);

    if (!updated) {
      throw new NotFoundException('Admin user not found');
    }

    const afterState = this.authService.sanitizeAdmin(updated);

    await this.auditLogs.record({
      adminId: actorId,
      action: 'ADMIN_UPDATED',
      targetType: 'admin_user',
      targetId: id,
      reason: dto.reason,
      beforeState,
      afterState,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return afterState;
  }
}
