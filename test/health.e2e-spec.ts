import { ValidationPipe, VersioningType } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';

describe('Dashboard API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env['DATABASE_URL'] =
      process.env['DATABASE_URL'] ??
      'postgresql://kodipoint_dashboard:kodipoint_dashboard@localhost:5432/kodipoint_dashboard';
    process.env['JWT_SECRET'] = process.env['JWT_SECRET'] ?? 'e2e-test-secret';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('GET /api/v1/health returns ok publicly', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);

    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('kodipoint-dashboard-api');
  });

  it('GET /api/v1/config rejects unauthenticated requests with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/config').expect(401);
  });
});
