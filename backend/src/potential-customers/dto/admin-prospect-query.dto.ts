import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class AdminProspectQueryDto {
  @IsOptional()
  @IsIn(['pending', 'converted', 'ignored'])
  status?: 'pending' | 'converted' | 'ignored';

  @IsOptional()
  @IsIn(['website', 'gym'])
  source?: 'website' | 'gym';

  /** Desktop id of the staff member who brought them */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  broughtBy?: number;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
