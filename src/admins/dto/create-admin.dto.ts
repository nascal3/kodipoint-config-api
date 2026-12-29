import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { AdminRole } from '../../common/constants/permissions.js';

export class CreateAdminDto {
  @ApiProperty({ example: 'ops@kodipoint.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Jane' })
  @IsString()
  firstName: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
  lastName: string;

  @ApiProperty({ enum: AdminRole, default: AdminRole.SUPPORT })
  @IsEnum(AdminRole)
  role: AdminRole;

  @ApiPropertyOptional({
    minLength: 10,
    description: 'Omit to invite a Google-SSO-only admin account',
  })
  @IsOptional()
  @IsString()
  @MinLength(10)
  password?: string;
}
