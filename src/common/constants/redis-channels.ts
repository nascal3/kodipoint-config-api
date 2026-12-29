export const REDIS_KEYS = {
  CONFIG_GLOBAL: 'kodipoint:config:global',
  CONFIG_ORG: (orgId: string) => `kodipoint:config:org:${orgId}`,
  FLAGS_GLOBAL: 'kodipoint:flags:global',
  FLAGS_ORG: (orgId: string) => `kodipoint:flags:org:${orgId}`,
  PUBLIC_CLIENT_CONFIG: 'kodipoint:client-config:public',
} as const;

export const REDIS_CHANNELS = {
  CONFIG_UPDATED: 'kodipoint:config:updated',
  FLAGS_UPDATED: 'kodipoint:flags:updated',
} as const;
