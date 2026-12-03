import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsObject,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ROLES } from '../../auth/roles';
import { MIN_PASSWORD_LENGTH } from '../passwords';

export class AccountQueryDto {
  @ApiPropertyOptional({ enum: ROLES })
  @IsOptional()
  @IsIn(ROLES)
  role?: string;

  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: 'active' | 'inactive';

  @ApiPropertyOptional({ description: 'Name, phone or email' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

/** A new management account. It signs in with its email or phone (at least one). */
export class CreateAccountDto {
  @ApiProperty({ example: 'Sara Tesfaye' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name: string;

  @ApiProperty({ enum: ROLES, example: 'supervisor' })
  @IsIn(ROLES)
  role: string;

  @ApiPropertyOptional({ example: 'sara@elevateplc.com', description: 'Sign-in email' })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ example: '0911223344', description: 'Ethiopian mobile number; can also be used to sign in' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiProperty({ description: 'Initial password; the holder must change it at first sign-in' })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(128)
  password: string;
}

/** Changes to another account. Fields left out stay as they are; an empty string clears email or phone. */
export class UpdateAccountDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ enum: ROLES })
  @IsOptional()
  @IsIn(ROLES)
  role?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;
}

export class ResetPasswordDto {
  @ApiProperty({ description: 'The new temporary password; the holder must change it at next sign-in' })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(128)
  password: string;
}

export class SetAccountStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}

export class AccountDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ROLES }) role: string;
  @ApiProperty({ nullable: true }) email: string | null;
  @ApiProperty({ nullable: true }) phone: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty() mustChangePassword: boolean;
  @ApiProperty({ nullable: true }) lastLoginAt: Date | null;
  @ApiProperty({ nullable: true }) lockedUntil: Date | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty({
    description: 'Whether the signed-in user may reset this password',
  })
  canResetPassword: boolean;
  @ApiProperty({
    description: 'Whether the signed-in user may (de)activate this account',
  })
  canSetStatus: boolean;
  @ApiProperty({ description: 'Whether the signed-in user may edit this account' })
  canEdit: boolean;

  @ApiProperty({
    description: "Whether the signed-in user may change this account's permissions",
  })
  canManagePermissions: boolean;
}

export class SetPermissionsDto {
  @ApiProperty({
    description:
      "Per permission key: 'grant', 'deny', or null to go back to the role default. Keys left out are unchanged.",
    example: { 'finance.view': 'grant', 'sms.bulk': 'deny', 'staff.view': null },
  })
  @IsObject()
  overrides: Record<string, 'grant' | 'deny' | null>;
}
