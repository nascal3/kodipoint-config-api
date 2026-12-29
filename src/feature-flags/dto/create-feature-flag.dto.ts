import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches } from 'class-validator';

export class CreateFeatureFlagDto {
  @ApiProperty({ example: 'invoices.bulk_send' })
  @IsString()
  @Matches(/^[a-z0-9._-]+$/, {
    message: 'key must contain only lowercase letters, numbers, dots, underscores, or hyphens',
  })
  key: string;

  @ApiProperty({ example: 'Bulk Invoice Sending' })
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  enabledGlobally?: boolean = false;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  frontendExposed?: boolean = false;
}
