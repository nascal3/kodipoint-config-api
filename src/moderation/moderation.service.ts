import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { CoreApiClientService } from '../core-api-client/core-api-client.service.js';
import { CoreReadonlyDatabaseService } from '../database/core-readonly-db.service.js';
import type { UpdateOrgStatusDto } from './dto/update-org-status.dto.js';
import type { UpdateUserStatusDto } from './dto/update-user-status.dto.js';

@Injectable()
export class ModerationService {
  constructor(
    private readonly coreDb: CoreReadonlyDatabaseService,
    private readonly coreApi: CoreApiClientService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async listOrganizations(limit = 50, offset = 0) {
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    const safeOffset = Math.max(offset, 0);

    const result = await this.coreDb.query(
      `SELECT o.id, o.name, o.owner_id, o.billing_email, o.billing_phone,
              o.status, o.created_at, o.updated_at,
              (SELECT COUNT(*)::int FROM organization_members m WHERE m.organization_id = o.id) AS member_count,
              (SELECT COUNT(*)::int FROM properties p WHERE p.manager_id = o.id) AS property_count
       FROM organizations o
       ORDER BY o.created_at DESC
       LIMIT $1 OFFSET $2`,
      [safeLimit, safeOffset],
    );

    return result.rows;
  }

  async getOrganizationDetail(orgId: string) {
    const orgResult = await this.coreDb.query(
      `SELECT id, name, owner_id, office_address, billing_email, billing_phone,
              billing_address, status, created_at, updated_at
       FROM organizations
       WHERE id = $1`,
      [orgId],
    );

    const org = orgResult.rows[0];
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const membersResult = await this.coreDb.query(
      `SELECT m.id, m.user_id, m.is_owner, m.status, u.email, u.first_name, u.last_name,
              COALESCE(
                ARRAY_AGG(mp.permission) FILTER (WHERE mp.permission IS NOT NULL),
                '{}'
              ) AS permissions
       FROM organization_members m
       JOIN users u ON u.id = m.user_id
       LEFT JOIN organization_member_permissions mp ON mp.member_id = m.id
       WHERE m.organization_id = $1
       GROUP BY m.id, u.email, u.first_name, u.last_name`,
      [orgId],
    );

    return {
      ...org,
      members: membersResult.rows,
    };
  }

  async listUsers(limit = 50, offset = 0) {
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    const safeOffset = Math.max(offset, 0);

    const result = await this.coreDb.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.status,
              u.created_at, u.updated_at,
              (SELECT COUNT(*)::int FROM oauth_accounts oa WHERE oa.user_id = u.id) AS oauth_count,
              (SELECT COUNT(*)::int FROM organization_members m WHERE m.user_id = u.id) AS membership_count
       FROM users u
       ORDER BY u.created_at DESC
       LIMIT $1 OFFSET $2`,
      [safeLimit, safeOffset],
    );

    return result.rows;
  }

  async updateOrganizationStatus(
    orgId: string,
    dto: UpdateOrgStatusDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const response = await this.coreApi.request({
      method: 'PATCH',
      path: `/api/v1/internal/admin/organizations/${orgId}/status`,
      body: { status: dto.status, reason: dto.reason },
      actorAdminId: actorId,
    });

    await this.auditLogs.record({
      adminId: actorId,
      action: 'ORG_STATUS_UPDATED',
      targetType: 'organization',
      targetId: orgId,
      reason: dto.reason,
      afterState: { status: dto.status, coreResponse: response },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return response;
  }

  async updateUserStatus(
    userId: string,
    dto: UpdateUserStatusDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const response = await this.coreApi.request({
      method: 'PATCH',
      path: `/api/v1/internal/admin/users/${userId}/status`,
      body: { status: dto.status, reason: dto.reason },
      actorAdminId: actorId,
    });

    await this.auditLogs.record({
      adminId: actorId,
      action: 'USER_STATUS_UPDATED',
      targetType: 'user',
      targetId: userId,
      reason: dto.reason,
      afterState: { status: dto.status, coreResponse: response },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return response;
  }
}
