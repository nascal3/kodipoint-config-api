import { Injectable } from '@nestjs/common';
import { CoreReadonlyDatabaseService } from '../database/core-readonly-db.service.js';

@Injectable()
export class AnalyticsService {
  constructor(private readonly coreDb: CoreReadonlyDatabaseService) {}

  async getOverview() {
    const [orgs, users, properties, units, tenancies] = await Promise.all([
      this.coreDb.query<{ status: string; count: string }>(
        'SELECT status, COUNT(*)::text AS count FROM organizations GROUP BY status',
      ),
      this.coreDb.query<{ status: string; count: string }>(
        'SELECT status, COUNT(*)::text AS count FROM users GROUP BY status',
      ),
      this.coreDb.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM properties',
      ),
      this.coreDb.query<{ status: string; count: string }>(
        'SELECT status, COUNT(*)::text AS count FROM property_units GROUP BY status',
      ),
      this.coreDb.query<{ status: string; count: string }>(
        'SELECT status, COUNT(*)::text AS count FROM tenancies GROUP BY status',
      ),
    ]);

    return {
      organizationsByStatus: this.toCountMap(orgs.rows),
      usersByStatus: this.toCountMap(users.rows),
      totalProperties: Number(properties.rows[0]?.count ?? 0),
      unitsByStatus: this.toCountMap(units.rows),
      tenanciesByStatus: this.toCountMap(tenancies.rows),
    };
  }

  async getFinancialSummary() {
    const [invoices, paymentsByMethod, comms] = await Promise.all([
      this.coreDb.query<{
        status: string;
        count: string;
        total_amount: string;
        amount_paid: string;
        balance_due: string;
      }>(
        `SELECT status,
                COUNT(*)::text AS count,
                COALESCE(SUM(total_amount), 0)::text AS total_amount,
                COALESCE(SUM(amount_paid), 0)::text AS amount_paid,
                COALESCE(SUM(balance_due), 0)::text AS balance_due
         FROM invoices
         GROUP BY status`,
      ),
      this.coreDb.query<{
        payment_method: string;
        count: string;
        total_amount: string;
      }>(
        `SELECT payment_method,
                COUNT(*)::text AS count,
                COALESCE(SUM(amount), 0)::text AS total_amount
         FROM payments
         WHERE status = 'SUCCESSFUL'
         GROUP BY payment_method`,
      ),
      this.coreDb.query<{
        invoices_sms_sent: string;
        invoices_email_sent: string;
        receipts_sms_sent: string;
        receipts_email_sent: string;
      }>(
        `SELECT
           (SELECT COUNT(*)::text FROM invoices WHERE sms_sent IS NOT NULL) AS invoices_sms_sent,
           (SELECT COUNT(*)::text FROM invoices WHERE email_send IS NOT NULL) AS invoices_email_sent,
           (SELECT COUNT(*)::text FROM receipts WHERE sms_sent IS NOT NULL) AS receipts_sms_sent,
           (SELECT COUNT(*)::text FROM receipts WHERE email_send IS NOT NULL) AS receipts_email_sent`,
      ),
    ]);

    return {
      invoicesByStatus: invoices.rows,
      successfulPaymentsByMethod: paymentsByMethod.rows,
      commsDelivery: comms.rows[0] ?? {
        invoices_sms_sent: '0',
        invoices_email_sent: '0',
        receipts_sms_sent: '0',
        receipts_email_sent: '0',
      },
    };
  }

  private toCountMap(rows: Array<{ status: string; count: string }>) {
    const map: Record<string, number> = {};
    for (const row of rows) {
      map[row.status] = Number(row.count);
    }
    return map;
  }
}
