import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpsertReleasePolicyDto {
  @ApiProperty({ example: 'ng-web' })
  @IsString()
  platform: string;

  @ApiProperty({ example: '1.2.0' })
  @IsString()
  minVersion: string;

  @ApiProperty({ example: '1.4.0' })
  @IsString()
  latestVersion: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  forceUpdate?: boolean = false;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  maintenanceMsg?: string;
}
