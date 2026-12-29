import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDefined,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ConfigCategory } from '../../common/constants/config-keys.js';

export const CONFIG_SCOPES = ['GLOBAL', 'ORGANIZATION'] as const;
export type ConfigScope = (typeof CONFIG_SCOPES)[number];

export const CONFIG_CATEGORIES = Object.values(ConfigCategory);

export class UpsertConfigDto {
  @ApiProperty({ example: 'comms.sms.provider' })
  @IsString()
  key: string;

  @ApiProperty({ enum: CONFIG_CATEGORIES })
  @IsIn(CONFIG_CATEGORIES)
  category: ConfigCategory;

  @ApiProperty({ enum: CONFIG_SCOPES, default: 'GLOBAL' })
  @IsOptional()
  @IsIn(CONFIG_SCOPES)
  scope?: ConfigScope = 'GLOBAL';

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required when scope is ORGANIZATION',
  })
  @IsOptional()
  @IsUUID()
  orgId?: string;

  @ApiProperty({ example: 'africas_talking' })
  @IsDefined()
  value: unknown;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @ApiPropertyOptional({ description: 'Reason recorded in version history & audit log' })
  @IsOptional()
  @IsString()
  reason?: string;
}
