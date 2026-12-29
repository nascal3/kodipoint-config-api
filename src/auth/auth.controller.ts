import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CurrentAdmin } from '../common/decorators/current-admin.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import type {
  AuthenticatedAdmin,
  GoogleAdminProfile,
} from '../common/types/authenticated-admin.type.js';
import { AuthService } from './auth.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { AdminGoogleAuthGuard } from './guards/admin-google-auth.guard.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Platform admin email/password login' })
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Public()
  @Get('google')
  @UseGuards(AdminGoogleAuthGuard)
  @ApiOperation({ summary: 'Start invite-only Google OAuth admin login' })
  googleAuth(): void {
    // Handled by Passport redirect to Google
  }

  @Public()
  @Get('google/redirect')
  @UseGuards(AdminGoogleAuthGuard)
  @ApiOperation({ summary: 'Google OAuth callback for platform admins' })
  async googleAuthRedirect(@Req() req: Request, @Res() res: Response) {
    const frontendUrl =
      this.configService.get<string>('DASHBOARD_FRONTEND_URL') ??
      'http://localhost:4300';

    try {
      const profile = req.user as GoogleAdminProfile;
      const result = await this.authService.loginWithGoogle(profile, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      const params = new URLSearchParams({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
      });

      res.redirect(`${frontendUrl}/auth/callback?${params.toString()}`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Google login failed';
      const params = new URLSearchParams({ error: message });
      res.redirect(`${frontendUrl}/auth/error?${params.toString()}`);
    }
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate admin refresh token and issue new JWT' })
  refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @ApiBearerAuth('admin-access-token')
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke current admin refresh session' })
  logout(
    @Body() dto: RefreshTokenDto,
    @CurrentAdmin('id') adminId: string,
    @Req() req: Request,
  ) {
    return this.authService.logout(dto.refreshToken, adminId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @ApiBearerAuth('admin-access-token')
  @Get('me')
  @ApiOperation({ summary: 'Get authenticated admin profile and permissions' })
  me(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return admin;
  }

  @ApiBearerAuth('admin-access-token')
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change or set password for current admin' })
  changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentAdmin('id') adminId: string,
    @Req() req: Request,
  ) {
    return this.authService.changePassword(adminId, dto, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }
}
