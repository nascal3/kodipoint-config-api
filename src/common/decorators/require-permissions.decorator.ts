import { SetMetadata } from '@nestjs/common';
import type { AdminPermission } from '../constants/permissions.js';

export const REQUIRED_PERMISSIONS_KEY = 'requiredPermissions';
export const RequirePermissions = (...permissions: AdminPermission[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
