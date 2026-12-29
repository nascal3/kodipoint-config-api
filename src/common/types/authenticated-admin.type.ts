import type {
  AdminPermission,
  AdminRole,
} from '../constants/permissions.js';

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: AdminRole;
  status: string;
  permissions: AdminPermission[];
}

export interface GoogleAdminProfile {
  googleId: string;
  email: string;
  firstName: string;
  lastName: string;
  picture?: string;
}
