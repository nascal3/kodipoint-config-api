import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class DlqActionDto {
  @ApiProperty({ default: 10, minimum: 1, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  count = 10;

  @ApiPropertyOptional({ description: 'Reason recorded in audit log' })
  @IsOptional()
  @IsString()
  reason?: string;
}
