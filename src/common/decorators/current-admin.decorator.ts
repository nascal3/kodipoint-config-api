import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedAdmin } from '../types/authenticated-admin.type.js';

export const CurrentAdmin = createParamDecorator(
  (
    data: keyof AuthenticatedAdmin | undefined,
    ctx: ExecutionContext,
  ): AuthenticatedAdmin | AuthenticatedAdmin[keyof AuthenticatedAdmin] | undefined => {
    const request = ctx
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedAdmin }>();
    const admin = request.user;

    if (!data || !admin) {
      return admin;
    }

    return admin[data];
  },
);
