import {
  Injectable,
  ServiceUnavailableException,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class AdminGoogleAuthGuard extends AuthGuard('admin-google') {
  constructor(private readonly configService: ConfigService) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    const clientId = this.configService.get<string>('ADMIN_GOOGLE_CLIENT_ID');
    const clientSecret = this.configService.get<string>(
      'ADMIN_GOOGLE_CLIENT_SECRET',
    );

    if (!clientId || !clientSecret) {
      throw new ServiceUnavailableException(
        'Admin Google OAuth is not configured on this server',
      );
    }

    return super.canActivate(context);
  }
}
