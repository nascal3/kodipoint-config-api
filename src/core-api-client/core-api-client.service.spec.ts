import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { signInternalRequest } from './core-api-client.service.js';

describe('signInternalRequest', () => {
  it('produces deterministic HMAC-SHA256 signature over timestamp.body', () => {
    const secret = 'test-secret';
    const timestamp = '1700000000';
    const body = JSON.stringify({ status: 'INACTIVE', reason: 'Billing hold' });

    const expected = createHmac('sha256', secret)
      .update(`${timestamp}.${body}`)
      .digest('hex');

    expect(signInternalRequest(secret, timestamp, body)).toBe(expected);
  });
});
