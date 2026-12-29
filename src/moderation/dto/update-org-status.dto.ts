import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, MinLength } from 'class-validator';

export const CORE_ORG_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export type CoreOrgStatus = (typeof CORE_ORG_STATUSES)[number];

export class UpdateOrgStatusDto {
  @ApiProperty({ enum: CORE_ORG_STATUSES })
  @IsIn(CORE_ORG_STATUSES)
  status: CoreOrgStatus;

  @ApiProperty({ example: 'Suspended due to compliance review' })
  @IsString()
  @MinLength(3)
  reason: string;
}
