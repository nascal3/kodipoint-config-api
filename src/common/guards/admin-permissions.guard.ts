import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  ADMIN_ROLE_PERMISSIONS,
  AdminRole,
  type AdminPermission,
} from '../constants/permissions.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { REQUIRED_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator.js';
import type { AuthenticatedAdmin } from '../types/authenticated-admin.type.js';

@Injectable()
export class AdminPermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<
      AdminPermission[] | undefined
    >(REQUIRED_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedAdmin }>();
    const admin = request.user;

    if (!admin) {
      throw new ForbiddenException('Admin authentication context is missing');
    }

    if (admin.role === AdminRole.SUPER_ADMIN) {
      return true;
    }

    const granted = new Set<AdminPermission>(
      admin.permissions ?? ADMIN_ROLE_PERMISSIONS[admin.role] ?? [],
    );

    const missing = requiredPermissions.filter(
      (permission) => !granted.has(permission),
    );

    if (missing.length > 0) {
      throw new ForbiddenException(
        `Missing required permissions: ${missing.join(', ')}`,
      );
    }

    return true;
  }
}
