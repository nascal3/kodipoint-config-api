import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { ConfigCategory } from '../../common/constants/config-keys.js';
import { CONFIG_CATEGORIES, CONFIG_SCOPES, type ConfigScope } from './upsert-config.dto.js';

export class QueryConfigDto {
  @ApiPropertyOptional({ enum: CONFIG_CATEGORIES })
  @IsOptional()
  @IsIn(CONFIG_CATEGORIES)
  category?: ConfigCategory;

  @ApiPropertyOptional({ enum: CONFIG_SCOPES })
  @IsOptional()
  @IsIn(CONFIG_SCOPES)
  scope?: ConfigScope;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  orgId?: string;
}
