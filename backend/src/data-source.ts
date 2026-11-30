import 'reflect-metadata';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';

config();

/**
 * For the TypeORM CLI and scripts (migrations, create:admin). The running app builds
 * its own connection in config/database.config.ts from the same settings.
 */
const url = process.env.DATABASE_URL;

export default new DataSource({
  type: 'postgres',
  url,
  entities: [__dirname + '/**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false,
  logging: false,
  ssl: url?.includes('sslmode=require') ? { rejectUnauthorized: false } : false,
});
