import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import type { QueryAuditLogsDto } from './dto/query-audit-logs.dto.js';

export interface RecordAuditLogInput {
  adminId: string;
  action: string;
  targetType: string;
  targetId?: string;
  reason?: string;
  beforeState?: unknown;
  afterState?: unknown;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditLogsService {
  private readonly logger = new Logger(AuditLogsService.name);

  constructor(private readonly prisma: DatabaseService) {}

  async record(input: RecordAuditLogInput): Promise<void> {
    try {
      await this.prisma.db.orm.public.AdminAuditLog.create({
        adminId: input.adminId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId ?? null,
        reason: input.reason ?? null,
        beforeState: (input.beforeState ?? null) as never,
        afterState: (input.afterState ?? null) as never,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      });
    } catch (error) {
      this.logger.error(
        `Failed to record audit log (${input.action} on ${input.targetType}): ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async findAll(query: QueryAuditLogsDto) {
    const where: Record<string, string> = {};

    if (query.adminId) {
      where['adminId'] = query.adminId;
    }
    if (query.action) {
      where['action'] = query.action;
    }
    if (query.targetType) {
      where['targetType'] = query.targetType;
    }
    if (query.targetId) {
      where['targetId'] = query.targetId;
    }

    const records = await this.prisma.db.orm.public.AdminAuditLog
      .where(where)
      .all();

    const limit = query.limit ?? 50;
    return [...records]
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, limit);
  }
}
