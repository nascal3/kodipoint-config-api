import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, MinLength } from 'class-validator';

export const CORE_USER_STATUSES = ['ACTIVE', 'INACTIVE', 'BANNED'] as const;
export type CoreUserStatus = (typeof CORE_USER_STATUSES)[number];

export class UpdateUserStatusDto {
  @ApiProperty({ enum: CORE_USER_STATUSES })
  @IsIn(CORE_USER_STATUSES)
  status: CoreUserStatus;

  @ApiProperty({ example: 'Account compromised — manual review required' })
  @IsString()
  @MinLength(3)
  reason: string;
}
