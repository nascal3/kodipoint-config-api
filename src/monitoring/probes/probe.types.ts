export type ProbeServiceName =
  | 'CORE_API'
  | 'POSTGRES_CORE'
  | 'REDIS'
  | 'RABBITMQ';

export type ProbeHealthStatus = 'UP' | 'DEGRADED' | 'DOWN';

export interface ProbeResult {
  service: ProbeServiceName;
  status: ProbeHealthStatus;
  latencyMs: number | null;
  details: Record<string, unknown>;
  checkedAt: string;
}
