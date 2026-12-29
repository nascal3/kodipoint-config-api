import 'dotenv/config';
import * as argon2 from 'argon2';
import { db } from '../prisma/db.js';

async function main() {
  const email = process.env['SEED_ADMIN_EMAIL']?.trim().toLowerCase();
  const password = process.env['SEED_ADMIN_PASSWORD'];
  const firstName = process.env['SEED_ADMIN_FIRST_NAME']?.trim() || 'Super';
  const lastName = process.env['SEED_ADMIN_LAST_NAME']?.trim() || 'Admin';

  if (!email) {
    throw new Error('SEED_ADMIN_EMAIL is required');
  }

  const existing = await db.orm.public.AdminUser.where({ email }).first();
  if (existing) {
    console.log(`Super admin already exists: ${email} (${existing.id})`);
    return;
  }

  const passwordHash = password ? await argon2.hash(password) : null;

  const created = await db.orm.public.AdminUser.create({
    email,
    passwordHash,
    firstName,
    lastName,
    role: 'SUPER_ADMIN',
    status: 'ACTIVE',
    lastLoginAt: null,
    passwordUpdatedAt: passwordHash ? (new Date() as never) : null,
  });

  console.log(
    `Created SUPER_ADMIN: ${created.email} (${created.id}) [password=${passwordHash ? 'set' : 'google-sso-only'}]`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('Failed to seed super admin:', error);
    process.exit(1);
  });
