import { Global, Module } from '@nestjs/common';
import { CoreReadonlyDatabaseService } from './core-readonly-db.service.js';
import { DatabaseService } from './database.service.js';

@Global()
@Module({
  providers: [DatabaseService, CoreReadonlyDatabaseService],
  exports: [DatabaseService, CoreReadonlyDatabaseService],
})
export class DatabaseModule {}
