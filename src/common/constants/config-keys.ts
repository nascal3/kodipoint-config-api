export const ConfigCategory = {
  SYSTEM: 'SYSTEM',
  COMMS_SMS: 'COMMS_SMS',
  COMMS_EMAIL: 'COMMS_EMAIL',
  RATE_LIMIT: 'RATE_LIMIT',
  MAINTENANCE: 'MAINTENANCE',
  FRONTEND: 'FRONTEND',
} as const;

export type ConfigCategory =
  (typeof ConfigCategory)[keyof typeof ConfigCategory];

export interface RuntimeConfigDefinition {
  key: string;
  category: ConfigCategory;
  description: string;
  defaultValue: unknown;
}

export const RUNTIME_CONFIG_REGISTRY: RuntimeConfigDefinition[] = [
  {
    key: 'maintenance.enabled',
    category: ConfigCategory.MAINTENANCE,
    description: 'Enable or disable global maintenance mode across core API',
    defaultValue: false,
  },
  {
    key: 'maintenance.message',
    category: ConfigCategory.MAINTENANCE,
    description: 'Message displayed during maintenance windows',
    defaultValue: 'System is undergoing scheduled maintenance. Please check back shortly.',
  },
  {
    key: 'maintenance.allow_ips',
    category: ConfigCategory.MAINTENANCE,
    description: 'IP addresses permitted to bypass maintenance mode',
    defaultValue: [],
  },
  {
    key: 'comms.sms.enabled',
    category: ConfigCategory.COMMS_SMS,
    description: 'Master toggle for outbound SMS delivery',
    defaultValue: true,
  },
  {
    key: 'comms.sms.provider',
    category: ConfigCategory.COMMS_SMS,
    description: 'Active SMS provider (africas_talking | disabled)',
    defaultValue: 'africas_talking',
  },
  {
    key: 'comms.email.enabled',
    category: ConfigCategory.COMMS_EMAIL,
    description: 'Master toggle for outbound email delivery',
    defaultValue: true,
  },
  {
    key: 'comms.email.provider',
    category: ConfigCategory.COMMS_EMAIL,
    description: 'Active email provider (resend | smtp | disabled)',
    defaultValue: 'resend',
  },
  {
    key: 'rate_limit.default.ttl_ms',
    category: ConfigCategory.RATE_LIMIT,
    description: 'Default throttling window in milliseconds',
    defaultValue: 60_000,
  },
  {
    key: 'rate_limit.default.limit',
    category: ConfigCategory.RATE_LIMIT,
    description: 'Maximum requests per IP/user per throttling window',
    defaultValue: 100,
  },
  {
    key: 'auth.google_oauth.enabled',
    category: ConfigCategory.SYSTEM,
    description: 'Enable or disable Google OAuth sign-in on core API',
    defaultValue: true,
  },
  {
    key: 'auth.signup.enabled',
    category: ConfigCategory.SYSTEM,
    description: 'Allow new organization/user self-signup on core API',
    defaultValue: true,
  },
];
