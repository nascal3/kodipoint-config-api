import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import {
  ADMIN_ROLE_PERMISSIONS,
  AdminPermission,
  AdminRole,
} from '../constants/permissions.js';
import type { AuthenticatedAdmin } from '../types/authenticated-admin.type.js';
import { AdminPermissionsGuard } from './admin-permissions.guard.js';

function createContext(admin?: AuthenticatedAdmin): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user: admin }),
    }),
  } as unknown as ExecutionContext;
}

function makeAdmin(role: AdminRole): AuthenticatedAdmin {
  return {
    id: 'admin-1',
    email: 'admin@kodipoint.local',
    firstName: 'Test',
    lastName: 'Admin',
    role,
    status: 'ACTIVE',
    permissions: ADMIN_ROLE_PERMISSIONS[role],
  };
}

describe('AdminPermissionsGuard', () => {
  it('allows public routes without checking permissions', () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockReturnValueOnce(true)
        .mockReturnValueOnce([AdminPermission.ADMINS_MANAGE]),
    } as unknown as Reflector;

    const guard = new AdminPermissionsGuard(reflector);
    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('allows SUPER_ADMIN for any required permission', () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce([AdminPermission.ADMINS_MANAGE]),
    } as unknown as Reflector;

    const guard = new AdminPermissionsGuard(reflector);
    expect(guard.canActivate(createContext(makeAdmin(AdminRole.SUPER_ADMIN)))).toBe(true);
  });

  it('allows OPS to replay queues', () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce([AdminPermission.QUEUES_REPLAY]),
    } as unknown as Reflector;

    const guard = new AdminPermissionsGuard(reflector);
    expect(guard.canActivate(createContext(makeAdmin(AdminRole.OPS)))).toBe(true);
  });

  it('blocks SUPPORT from managing admins or replaying queues', () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce([AdminPermission.ADMINS_MANAGE]),
    } as unknown as Reflector;

    const guard = new AdminPermissionsGuard(reflector);
    expect(() =>
      guard.canActivate(createContext(makeAdmin(AdminRole.SUPPORT))),
    ).toThrow(ForbiddenException);
  });

  it('blocks VIEWER from write permissions', () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce([AdminPermission.CONFIG_WRITE]),
    } as unknown as Reflector;

    const guard = new AdminPermissionsGuard(reflector);
    expect(() =>
      guard.canActivate(createContext(makeAdmin(AdminRole.VIEWER))),
    ).toThrow(ForbiddenException);
  });
});
