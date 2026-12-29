import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, catchError, tap, throwError } from 'rxjs';

interface AuthenticatedAdminLike {
  id: string;
  email: string;
}

type RequestWithAdmin = Request & { user?: AuthenticatedAdminLike };

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithAdmin>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();

    const { method, originalUrl } = request;
    const admin = request.user;
    const adminContext = admin
      ? ` adminId=${admin.id} email=${admin.email}`
      : '';

    return next.handle().pipe(
      tap(() => {
        const durationMs = Date.now() - startedAt;
        const statusCode = response.statusCode;
        const message = `${method} ${originalUrl} -> ${statusCode} (${durationMs}ms)${adminContext}`;

        if (statusCode >= 500) {
          this.logger.error(`ERROR ${message}`);
        } else if (statusCode >= 400) {
          this.logger.warn(`WARN ${message}`);
        } else {
          this.logger.log(`SUCCESS ${message}`);
        }
      }),
      catchError((error: unknown) => {
        const durationMs = Date.now() - startedAt;
        const status =
          error instanceof HttpException
            ? error.getStatus()
            : HttpStatus.INTERNAL_SERVER_ERROR;

        const message = `${method} ${originalUrl} -> ${status} (${durationMs}ms)${adminContext}`;
        const errorMessage =
          error instanceof Error ? error.message : String(error);

        if (status >= 500) {
          this.logger.error(
            `ERROR ${message} :: ${errorMessage}`,
            error instanceof Error ? error.stack : undefined,
          );
        } else {
          this.logger.warn(`WARN ${message} :: ${errorMessage}`);
        }

        return throwError(() => error);
      }),
    );
  }
}
