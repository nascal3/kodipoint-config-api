import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, type Profile } from 'passport-google-oauth20';
import type { GoogleAdminProfile } from '../../common/types/authenticated-admin.type.js';

@Injectable()
export class AdminGoogleStrategy extends PassportStrategy(
  Strategy,
  'admin-google',
) {
  private readonly configured: boolean;

  constructor(configService: ConfigService) {
    const clientID = configService.get<string>('ADMIN_GOOGLE_CLIENT_ID');
    const clientSecret = configService.get<string>('ADMIN_GOOGLE_CLIENT_SECRET');
    const callbackURL =
      configService.get<string>('ADMIN_GOOGLE_CALLBACK_URL') ??
      'http://localhost:3001/api/v1/auth/google/redirect';

    super({
      clientID: clientID || 'unconfigured-client-id',
      clientSecret: clientSecret || 'unconfigured-client-secret',
      callbackURL,
      scope: ['email', 'profile'],
    });

    this.configured = Boolean(clientID && clientSecret);
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): GoogleAdminProfile {
    if (!this.configured) {
      throw new ServiceUnavailableException(
        'Admin Google OAuth is not configured on this server',
      );
    }

    const email = profile.emails?.[0]?.value?.trim().toLowerCase();
    if (!email) {
      throw new UnauthorizedException(
        'Google did not provide an email address',
      );
    }

    const emailVerified =
      (profile as Profile & { _json?: { email_verified?: boolean } })._json
        ?.email_verified === true;

    if (!emailVerified) {
      throw new UnauthorizedException(
        'A verified Google email address is required',
      );
    }

    return {
      googleId: profile.id,
      email,
      firstName: profile.name?.givenName?.trim() || 'Admin',
      lastName: profile.name?.familyName?.trim() || 'User',
      picture: profile.photos?.[0]?.value,
    };
  }
}
