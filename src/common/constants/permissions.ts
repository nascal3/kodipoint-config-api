export const AdminRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  OPS: 'OPS',
  SUPPORT: 'SUPPORT',
  VIEWER: 'VIEWER',
} as const;

export type AdminRole = (typeof AdminRole)[keyof typeof AdminRole];

export const AdminPermission = {
  ADMINS_READ: 'admins:read',
  ADMINS_MANAGE: 'admins:manage',
  AUDIT_LOGS_READ: 'audit_logs:read',
  CONFIG_READ: 'config:read',
  CONFIG_WRITE: 'config:write',
  CONFIG_ROLLBACK: 'config:rollback',
  FEATURE_FLAGS_READ: 'feature_flags:read',
  FEATURE_FLAGS_WRITE: 'feature_flags:write',
  FRONTEND_CONFIG_READ: 'frontend_config:read',
  FRONTEND_CONFIG_WRITE: 'frontend_config:write',
  MODERATION_READ: 'moderation:read',
  MODERATION_WRITE: 'moderation:write',
  MONITORING_READ: 'monitoring:read',
  QUEUES_READ: 'queues:read',
  QUEUES_REPLAY: 'queues:replay',
  QUEUES_PURGE: 'queues:purge',
  EVENTS_READ: 'events:read',
  ANALYTICS_READ: 'analytics:read',
  ALERTS_READ: 'alerts:read',
  ALERTS_MANAGE: 'alerts:manage',
} as const;

export type AdminPermission =
  (typeof AdminPermission)[keyof typeof AdminPermission];

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] =
  Object.values(AdminPermission);

export const ADMIN_ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  SUPER_ADMIN: [...ALL_ADMIN_PERMISSIONS],
  OPS: [
    AdminPermission.AUDIT_LOGS_READ,
    AdminPermission.CONFIG_READ,
    AdminPermission.CONFIG_WRITE,
    AdminPermission.CONFIG_ROLLBACK,
    AdminPermission.FEATURE_FLAGS_READ,
    AdminPermission.FEATURE_FLAGS_WRITE,
    AdminPermission.FRONTEND_CONFIG_READ,
    AdminPermission.FRONTEND_CONFIG_WRITE,
    AdminPermission.MODERATION_READ,
    AdminPermission.MONITORING_READ,
    AdminPermission.QUEUES_READ,
    AdminPermission.QUEUES_REPLAY,
    AdminPermission.QUEUES_PURGE,
    AdminPermission.EVENTS_READ,
    AdminPermission.ANALYTICS_READ,
    AdminPermission.ALERTS_READ,
    AdminPermission.ALERTS_MANAGE,
  ],
  SUPPORT: [
    AdminPermission.MODERATION_READ,
    AdminPermission.MODERATION_WRITE,
    AdminPermission.MONITORING_READ,
    AdminPermission.EVENTS_READ,
    AdminPermission.ANALYTICS_READ,
    AdminPermission.ALERTS_READ,
    AdminPermission.FEATURE_FLAGS_READ,
    AdminPermission.FRONTEND_CONFIG_READ,
    AdminPermission.CONFIG_READ,
  ],
  VIEWER: [
    AdminPermission.AUDIT_LOGS_READ,
    AdminPermission.CONFIG_READ,
    AdminPermission.FEATURE_FLAGS_READ,
    AdminPermission.FRONTEND_CONFIG_READ,
    AdminPermission.MODERATION_READ,
    AdminPermission.MONITORING_READ,
    AdminPermission.QUEUES_READ,
    AdminPermission.EVENTS_READ,
    AdminPermission.ANALYTICS_READ,
    AdminPermission.ALERTS_READ,
  ],
};
