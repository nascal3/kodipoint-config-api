import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service.js';
import type { RequestMeta } from '../auth/auth.service.js';
import { DatabaseService } from '../database/database.service.js';
import { StreamsService } from '../streams/streams.service.js';
import type {
  AlertSeverity,
  CreateAlertRuleDto,
} from './dto/create-alert-rule.dto.js';
import type { UpdateIncidentDto } from './dto/update-incident.dto.js';

@Injectable()
export class AlertsService {
  constructor(
    private readonly prisma: DatabaseService,
    private readonly auditLogs: AuditLogsService,
    private readonly streams: StreamsService,
  ) {}

  async createRule(
    dto: CreateAlertRuleDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const existing = await this.prisma.db.orm.public.AlertRule.where({
      name: dto.name.trim(),
    }).first();

    if (existing) {
      throw new ConflictException(`Alert rule "${dto.name}" already exists`);
    }

    const rule = await this.prisma.db.orm.public.AlertRule.create({
      name: dto.name.trim(),
      metric: dto.metric.trim(),
      operator: dto.operator,
      threshold: String(dto.threshold) as never,
      windowSeconds: dto.windowSeconds ?? 300,
      severity: dto.severity ?? 'HIGH',
      isEnabled: dto.isEnabled ?? true,
    });

    await this.auditLogs.record({
      adminId: actorId,
      action: 'ALERT_RULE_CREATED',
      targetType: 'alert_rule',
      targetId: rule.id,
      afterState: rule,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return rule;
  }

  async listRules() {
    return this.prisma.db.orm.public.AlertRule.all();
  }

  async listIncidents(status?: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED') {
    const incidents = status
      ? await this.prisma.db.orm.public.Incident.where({ status }).all()
      : await this.prisma.db.orm.public.Incident.all();

    return [...incidents].sort((a, b) =>
      String(b.openedAt).localeCompare(String(a.openedAt)),
    );
  }

  async openIncident(input: {
    ruleId?: string;
    title: string;
    description?: string;
    severity: AlertSeverity;
    context?: unknown;
  }) {
    const incident = await this.prisma.db.orm.public.Incident.create({
      ruleId: input.ruleId ?? null,
      title: input.title,
      description: input.description ?? null,
      severity: input.severity,
      status: 'OPEN',
      context: (input.context ?? null) as never,
      openedAt: new Date() as never,
      resolvedAt: null,
      resolvedBy: null,
    });

    this.streams.emit('incidents', 'incident.opened', incident);
    return incident;
  }

  async updateIncident(
    id: string,
    dto: UpdateIncidentDto,
    actorId: string,
    meta: RequestMeta = {},
  ) {
    const existing = await this.prisma.db.orm.public.Incident.where({
      id,
    }).first();

    if (!existing) {
      throw new NotFoundException('Incident not found');
    }

    const updated = await this.prisma.db.orm.public.Incident.where({
      id,
    }).updateFirst({
      status: dto.status,
      resolvedAt:
        dto.status === 'RESOLVED' ? (new Date() as never) : existing.resolvedAt,
      resolvedBy: dto.status === 'RESOLVED' ? actorId : existing.resolvedBy,
    });

    if (!updated) {
      throw new NotFoundException('Incident not found');
    }

    this.streams.emit('incidents', 'incident.updated', updated);

    await this.auditLogs.record({
      adminId: actorId,
      action: `INCIDENT_${dto.status}`,
      targetType: 'incident',
      targetId: id,
      reason: dto.reason,
      beforeState: existing,
      afterState: updated,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return updated;
  }
}
