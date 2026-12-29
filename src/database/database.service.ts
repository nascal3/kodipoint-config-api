import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { db as prismaDb, type PrismaDb } from '../prisma/db.js';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  public readonly db: PrismaDb = prismaDb;

  async onModuleDestroy(): Promise<void> {
    if (typeof (this.db as { close?: () => Promise<void> }).close === 'function') {
      await (this.db as { close: () => Promise<void> }).close();
      this.logger.log('Dashboard database connection closed');
    }
  }
}
