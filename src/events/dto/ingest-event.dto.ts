import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export const EVENT_LEVELS = [
  'DEBUG',
  'INFO',
  'WARN',
  'ERROR',
  'CRITICAL',
] as const;
export type EventLevel = (typeof EVENT_LEVELS)[number];

export class IngestEventDto {
  @ApiProperty({ example: 'kodipoint-nest-api' })
  @IsString()
  source: string;

  @ApiProperty({ example: 'http.request' })
  @IsString()
  eventType: string;

  @ApiPropertyOptional({ enum: EVENT_LEVELS, default: 'INFO' })
  @IsOptional()
  @IsIn(EVENT_LEVELS)
  level?: EventLevel = 'INFO';

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  orgId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  requestId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  httpMethod?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  httpPath?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  statusCode?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  durationMs?: number;

  @ApiProperty({ example: 'POST /api/v1/payments -> 201 (42ms)' })
  @IsString()
  message: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  occurredAt?: string;
}
