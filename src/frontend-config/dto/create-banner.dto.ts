import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export const BANNER_SEVERITIES = ['INFO', 'WARNING', 'CRITICAL'] as const;
export type BannerSeverity = (typeof BANNER_SEVERITIES)[number];

export class CreateBannerDto {
  @ApiProperty({ example: 'Scheduled Maintenance' })
  @IsString()
  title: string;

  @ApiProperty({ example: 'Billing will be briefly unavailable on Sunday 02:00 EAT.' })
  @IsString()
  message: string;

  @ApiPropertyOptional({ enum: BANNER_SEVERITIES, default: 'INFO' })
  @IsOptional()
  @IsIn(BANNER_SEVERITIES)
  severity?: BannerSeverity = 'INFO';

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  dismissible?: boolean = true;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  endsAt?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  targetOrgId?: string;
}
