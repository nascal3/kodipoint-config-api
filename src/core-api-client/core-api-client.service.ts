import { createHmac, randomUUID } from 'node:crypto';
import {
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface InternalRequestOptions {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  actorAdminId: string;
  requestId?: string;
}

export function signInternalRequest(
  secret: string,
  timestamp: string,
  bodyString: string,
): string {
  return createHmac('sha256', secret)
    .update(`${timestamp}.${bodyString}`)
    .digest('hex');
}

@Injectable()
export class CoreApiClientService {
  constructor(private readonly configService: ConfigService) {}

  async request<T = unknown>(options: InternalRequestOptions): Promise<T> {
    const baseUrl = (
      this.configService.get<string>('CORE_API_URL') ?? 'http://localhost:3000'
    ).replace(/\/$/, '');
    const serviceKey = this.configService.get<string>(
      'CORE_INTERNAL_SERVICE_KEY',
    );

    if (!serviceKey) {
      throw new ServiceUnavailableException(
        'CORE_INTERNAL_SERVICE_KEY is not configured',
      );
    }

    const url = `${baseUrl}${options.path.startsWith('/') ? options.path : `/${options.path}`}`;
    const bodyString = options.body ? JSON.stringify(options.body) : '';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signInternalRequest(serviceKey, timestamp, bodyString);

    const response = await fetch(url, {
      method: options.method,
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Service-Key': serviceKey,
        'X-Timestamp': timestamp,
        'X-Signature': signature,
        'X-Actor-Admin-Id': options.actorAdminId,
        'X-Request-Id': options.requestId ?? randomUUID(),
      },
      body: bodyString || undefined,
      signal: AbortSignal.timeout(8_000),
    }).catch((error: unknown) => {
      throw new ServiceUnavailableException(
        `Core API internal request failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new ServiceUnavailableException(
        `Core API responded with HTTP ${response.status}${errorText ? `: ${errorText}` : ''}`,
      );
    }

    return (await response.json()) as T;
  }
}
