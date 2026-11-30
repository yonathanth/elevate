import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

/**
 * Every management login: admins and supervisors. Website-owned: sync never writes
 * here, and only an admin creates accounts.
 */
@Entity('admin')
export class Admin {
  @PrimaryGeneratedColumn('increment')
  id: number;

  /** Sign-in email; an account has an email, a phone, or both. */
  @Column({ type: 'varchar', length: 255, unique: true, nullable: true })
  @Index('idx_admin_email', { unique: true })
  email: string | null;

  /** bcrypt hash. */
  @Column({ type: 'varchar', length: 255 })
  password: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  /** admin | supervisor */
  @Column({ type: 'varchar', length: 50, default: 'admin' })
  role: string;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  /** Login phone, normalised to +2519XXXXXXXX / +2517XXXXXXXX. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  @Index('idx_admin_phone', { unique: true, where: '"phone" IS NOT NULL' })
  phone: string | null;

  /** The password is a temporary one (default or set by another admin) and must be replaced. */
  @Column({ type: 'boolean', default: false })
  mustChangePassword: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  passwordChangedAt: Date | null;

  /** Bumped on password change/reset or deactivation; older tokens stop working. */
  @Column({ type: 'int', default: 0 })
  tokenVersion: number;

  @Column({ type: 'int', default: 0 })
  failedLoginAttempts: number;

  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @Column({ type: 'int', nullable: true })
  createdById: number | null;

  /** Website-only contact details the account holder may edit. */
  @Column({ type: 'varchar', length: 255, nullable: true })
  contactEmail: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  telegramUsername: string | null;
}
