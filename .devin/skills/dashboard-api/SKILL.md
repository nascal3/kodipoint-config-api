---
name: dashboard-api
description: Architecture and implementation guide for kodipoint-config-api, the internal NestJS 12 operations/control-plane API that configures and monitors kodipoint-nest-api and kodipoint-ng-frontend. Covers the settled design decisions, module/file layout, Prisma 8 kodipoint_dashboard schema, Redis/Pub-Sub config propagation, internal admin API contracts, moderation via kodipoint-nest-api, monitoring/queues/SSE, and the phased build order. Use when implementing, extending, or debugging any feature of the dashboard API.
license: MIT
---

# kodipoint-config-api

Internal operations/control-plane NestJS 12 API for platform admins to **configure and monitor** `kodipoint-nest-api` (core API) and its Angular consumer `kodipoint-ng-frontend`. Full source plan: `dashboard_api_architecture_plan.md` in the repo root — read it for details; this skill is the working summary.

## Settled design decisions (do not relitigate)

- **Two databases.** `kodipoint-config-api` owns `kodipoint_dashboard` (read/write via Prisma 8). It also holds a **read-only** `pg.Pool` connection to the core `kodipoint` DB (`SELECT`-only role, `statement_timeout: 5000`, `max: 5`) for analytics/moderation inspection. Never store core DB write credentials here.
- **Core mutations go through `kodipoint-nest-api`.** Org/user status changes are proxied via authenticated `/internal/v1/*` endpoints (HMAC/API-key signed) so invariants, side effects, and audit events stay in the core API. This service never writes to the core DB directly.
- **Admin-only audience.** Separate `AdminUser` accounts (email/password via argon2 **and** Google OAuth, invite/allowlist-only — never auto-provision Google users). RBAC roles: `SUPER_ADMIN`, `OPS`, `SUPPORT`, `VIEWER`.
- **No secrets in DB.** Config stores provider names/toggles/limits only, never credentials.
- **Propagation = Redis write-through + Pub/Sub.** Every config/flag write persists to Postgres → updates Redis → publishes `kodipoint:config:updated` / `kodipoint:flags:updated`. `kodipoint-nest-api` subscribes and picks changes up without restart.
- **Monitoring is hybrid:** scheduled probes (API/DB/Redis/RabbitMQ) + RabbitMQ event ingestion + read-only queries on the core DB.
- **Live updates = REST + SSE** (`/api/v1/streams/*`) with JWT auth and 15s heartbeats.

## Stack

NestJS 12, **Prisma 8 contract-first** (`@prisma/orm-postgres`, `contract.prisma` under `src/prisma/`, emit via `npm run prisma:emit`), PostgreSQL, `ioredis`, RabbitMQ (`amqplib` + Management HTTP API), passport JWT + Google OAuth, argon2, Swagger, `@nestjs/schedule`, Vitest, Oxlint. ESM project: `.js` import suffixes, `vi.fn()` not `jest.fn()`. Follow the `nestjs`, `nestjs-feature`, `nestjs-auth`, `nestjs-data`, `nestjs-testing`, and `prisma-8` skills for framework mechanics — this skill covers only what is specific to this service.

## Module layout (`src/`)

Feature-per-directory, matching `kodipoint-nest-api` conventions:

- `prisma/` — `contract.prisma`, generated `contract.json`/`contract.d.ts`, `db.ts` runtime.
- `database/` — `DatabaseModule` exporting `DatabaseService` (RW dashboard DB) and `CoreReadonlyDatabaseService` (RO core DB pool).
- `common/` — `constants/` (`permissions.ts`, `config-keys.ts`, `redis-channels.ts`), `decorators/` (`@Public`, `@CurrentAdmin`, `@RequirePermissions`), `guards/` (admin JWT + permissions), `interceptors/` (logging, admin audit), exception filter.
- `auth/` — admin login, Google OAuth (`AdminGoogleStrategy`, `AdminGoogleAuthGuard`, `auth/google/redirect`), refresh rotation, logout, `me`, `change-password`.
- `admins/` — AdminUser CRUD & role management (SUPER_ADMIN only).
- `audit-logs/` — immutable `admin_audit_logs` query API.
- `core-api-client/` — typed HMAC-signed client for `kodipoint-nest-api` `/internal/v1/*` (retries, timeouts).
- `redis/` — shared client: cache + Pub/Sub publisher.
- `config-center/` — versioned runtime config, maintenance mode, comms toggles; admin CRUD + `public-config.controller.ts` serving `GET /api/v1/public/client-config` to ng-frontend.
- `feature-flags/` — global flags + per-org overrides; `frontendExposed` flags flow into client-config.
- `frontend-config/` — banners (INFO/WARNING/CRITICAL, schedule window, targetOrgId), release policy (minVersion/latestVersion/forceUpdate).
- `moderation/` — org/user inspection (RO core DB) + status mutations proxied to core `/internal/v1/admin/*`.
- `monitoring/` — scheduled probes (`probes/`: core-api, postgres, redis, rabbitmq) writing `health_check_snapshots`.
- `queues-monitor/` — RabbitMQ `kodipoint_queue`/`kodipoint_dlx`/`email_dlq`/`sms_dlq` stats, DLQ peek (PII-redacted), replay, purge.
- `events/` — `events.consumer.ts` ingesting structured events from core API into `activity_events`; filterable query API.
- `analytics/` — read-only KPI aggregates over the core DB (orgs, users, properties/units, invoices/payments, comms delivery).
- `alerts/` — threshold rules → `Incident` lifecycle (OPEN/ACKNOWLEDGED/RESOLVED).
- `streams/` — SSE endpoints `/streams/health`, `/streams/events`, `/streams/incidents`.
- `health/` — liveness/readiness for the dashboard API itself.
- `scripts/seed-super-admin.ts` — CLI bootstrap of the first SUPER_ADMIN.

## Database schema highlights (`kodipoint_dashboard`)

Prisma 8 syntax (`Uuid`, `temporal.createdAt()/updatedAt()`, `Json`, `@@map`, `@@index`). Model groups:

1. **Auth/RBAC/audit:** `AdminUser`, `AdminOAuthAccount`, `AdminSession`, `AdminAuditLog`.
2. **Config:** `SystemConfig` (+ `SystemConfigVersion` for rollback), `FeatureFlag` (+ `FeatureFlagOverride`), `FrontendBanner`, `FrontendReleasePolicy`.
3. **Monitoring:** `HealthCheckSnapshot`, `ActivityEvent`, `QueueMetricSnapshot`, `AlertRule`, `Incident`.

`orgId`/`userId` fields referencing core DB rows are **logical FKs only** (no cross-database relations). Add a retention cron to prune snapshots/events older than 30–90 days.

## Contracts

Redis keys: `kodipoint:config:global`, `kodipoint:config:org:{orgId}`, `kodipoint:flags:global`, `kodipoint:flags:org:{orgId}`, `kodipoint:client-config:public`. Channels: `kodipoint:config:updated`, `kodipoint:flags:updated`.

Core API calls (`X-Internal-Service-Key` or `X-Signature` HMAC-SHA256 over `timestamp.body`, `X-Timestamp` ±60s skew, `X-Actor-Admin-Id`, `X-Request-Id`):
- `PATCH /internal/v1/admin/organizations/:id/status`
- `PATCH /internal/v1/admin/users/:id/status`
- `POST /internal/v1/admin/users/:id/revoke-sessions`
- `POST /internal/v1/admin/cache/flush`

Config keys include `maintenance.*`, `comms.sms.*`, `comms.email.*`, `rate_limit.default.*`, `auth.google_oauth.enabled`, `auth.signup.enabled`. Google OAuth uses **separate** credentials: `ADMIN_GOOGLE_CLIENT_ID/SECRET/CALLBACK_URL`, `ADMIN_GOOGLE_ALLOWED_DOMAINS`, `DASHBOARD_FRONTEND_URL` — reject unknown emails and suspended admins, log `ADMIN_OAUTH_REJECTED`, never auto-provision.

## Phased build order

1. Foundation: deps (`@prisma/orm-postgres`, passport, argon2, ioredis, pg, amqplib, helmet, etc.), `prisma.config.ts`, contract emit, `DatabaseModule`, `RedisModule`, `main.ts` (`/api` prefix, URI v1, Helmet, ValidationPipe, Swagger `/api/docs`).
2. Auth/RBAC/audit: auth (password + Google), admins, audit-logs, guards, `seed-super-admin.ts`.
3. Config center, feature flags, frontend config, Redis write-through + Pub/Sub, public client-config.
4. Monitoring probes + scheduler, queues/DLQ monitor, alerts, SSE streams.
5. Event ingestion, analytics, core-api-client, moderation (+ companion `InternalAdminModule` in `kodipoint-nest-api`).
6. Hardening: Docker, rate limiting, retention jobs, PII redaction, e2e tests.

## Verification

`npm run prisma:emit && npm run lint && npm run build && npm run test && npm run test:e2e`. Key coverage: RBAC guard matrix per role, Google OAuth accept/reject paths, config write→Redis→Pub/Sub→rollback, HMAC signing/timeouts, DLQ replay + PII redaction, SSE auth rejection + heartbeats. Manual: seed SUPER_ADMIN, Swagger at `:3001/api/docs`, toggle flag → verify Redis + client-config, confirm RO role cannot write core DB, confirm core API reflects config changes without restart.
