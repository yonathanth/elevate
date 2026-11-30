import 'reflect-metadata';
import * as bcrypt from 'bcrypt';
import AppDataSource from '../src/data-source';
import { Admin } from '../src/entities/admin.entity';

/**
 * Creates an admin, or resets an existing account with that email to an admin with
 * this password. Either way the password must be changed at next sign-in.
 *   npm run create:admin -- admin@example.com 'a-long-password' "Full Name"
 * Falls back to ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME from the environment or .env.
 */
async function main(): Promise<void> {
  const email = (process.argv[2] || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.argv[3] || process.env.ADMIN_PASSWORD || '';
  const name = (process.argv[4] || process.env.ADMIN_NAME || 'Admin').trim();
  if (!email || !password) {
    console.error('Give an email and password: npm run create:admin -- <email> <password> [name]');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Use a password of at least 8 characters');
    process.exit(1);
  }

  await AppDataSource.initialize();
  try {
    const repo = AppDataSource.getRepository(Admin);
    const hash = await bcrypt.hash(password, 10);
    const existing = await repo.findOne({ where: { email } });
    if (existing) {
      existing.password = hash;
      existing.role = 'admin';
      existing.isActive = true;
      existing.mustChangePassword = true;
      existing.failedLoginAttempts = 0;
      existing.lockedUntil = null;
      existing.tokenVersion += 1;
      await repo.save(existing);
      console.log(`Reset ${email} (account ${existing.id}) as an admin.`);
    } else {
      const created = await repo.save(
        repo.create({ email, password: hash, name, role: 'admin', isActive: true, mustChangePassword: true }),
      );
      console.log(`Created admin ${email} (account ${created.id}).`);
    }
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
