import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';

export const getDatabaseConfig = (
  configService: ConfigService,
): TypeOrmModuleOptions => ({
  type: 'postgres',
  url: configService.get<string>('DATABASE_URL'),
  entities: [__dirname + '/../**/*.entity{.ts,.js}'],
  migrations: [__dirname + '/../migrations/*{.ts,.js}'],
  // Schema changes go through migrations (npm run migration:run), never auto-sync.
  synchronize: false,
  migrationsRun: false,
  logging: configService.get<string>('NODE_ENV') === 'development',
  ssl: configService.get<string>('DATABASE_URL')?.includes('sslmode=require')
    ? { rejectUnauthorized: false }
    : false,
});
