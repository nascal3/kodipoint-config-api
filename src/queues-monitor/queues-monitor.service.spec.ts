import { describe, expect, it, vi } from 'vitest';

vi.mock('../database/database.service.js', () => ({
  DatabaseService: class DatabaseService {},
}));

import { redactPayload } from './queues-monitor.service.js';

describe('redactPayload', () => {
  it('masks PII fields and attachment bytes recursively', () => {
    const input = {
      original: {
        to: 'tenant@example.com',
        phone: '+254712345678',
        subject: 'Invoice #1024',
        attachment: {
          filename: 'invoice.pdf',
          contentBase64: 'JVBERi0xLjQKJc...',
        },
      },
      error: 'SMTP timeout',
    };

    const result = redactPayload(input) as {
      original: {
        to: string;
        phone: string;
        subject: string;
        attachment: { filename: string; contentBase64: string };
      };
      error: string;
    };

    expect(result.original.to).toBe('te***om');
    expect(result.original.phone).toBe('+2***78');
    expect(result.original.subject).toBe('Invoice #1024');
    expect(result.original.attachment.contentBase64).toBe(
      '[REDACTED_ATTACHMENT]',
    );
    expect(result.original.attachment.filename).toBe('invoice.pdf');
    expect(result.error).toBe('SMTP timeout');
  });
});
