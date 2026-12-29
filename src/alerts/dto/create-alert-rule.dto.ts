import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export const ALERT_OPERATORS = ['GT', 'GTE', 'EQ'] as const;
export type AlertOperator = (typeof ALERT_OPERATORS)[number];

export const ALERT_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export class CreateAlertRuleDto {
  @ApiProperty({ example: 'Email DLQ Spike' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'dlq.email.depth' })
  @IsString()
  metric: string;

  @ApiProperty({ enum: ALERT_OPERATORS, default: 'GT' })
  @IsIn(ALERT_OPERATORS)
  operator: AlertOperator;

  @ApiProperty({ example: 10 })
  @IsNumber()
  threshold: number;

  @ApiPropertyOptional({ default: 300, minimum: 30 })
  @IsOptional()
  @IsInt()
  @Min(30)
  windowSeconds?: number = 300;

  @ApiPropertyOptional({ enum: ALERT_SEVERITIES, default: 'HIGH' })
  @IsOptional()
  @IsIn(ALERT_SEVERITIES)
  severity?: AlertSeverity = 'HIGH';

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean = true;
}
