# KodiPoint: Dashboard API

<p align="center">
  <a href="#" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

## Description

Internal control-plane API for the KodiPoint property management platform. It configures and monitors `kodipoint-nest-api` (the core API) and the admin frontend, and owns its own PostgreSQL database for platform-admin auth (email/password + Google OAuth with RBAC roles: `SUPER_ADMIN`, `OPS`, `SUPPORT`, `VIEWER`), system configuration with versioned history, feature flags, frontend banners/release policies, health & queue metric snapshots, activity events, alert rules, and incidents.

It connects to the core system over:

- A **read-only** PostgreSQL role on the core database (`CORE_DATABASE_URL`)
- An internal service-to-service HTTP client (`CORE_API_URL` + `CORE_INTERNAL_SERVICE_KEY`)
- The shared **Redis** cache/pub-sub and **RabbitMQ** broker + management API

All routes are versioned under `/api/v1` (health at `/api/v1/health`).

## Project setup

```bash
$ npm install
$ cp .env.example .env   # then fill in the values
```

### Define models contract (schema) Prisma:8

File location:
```angular2html
src/prisma/contract.prisma
```

For example:
```angular2html
model AdminUser {
    id                Uuid        @id @onCreate(uuid())
    email             String      @unique
    passwordHash      String?     @map("password_hash")
    role              AdminRole   @default(SUPPORT)
    status            AdminStatus @default(ACTIVE)

    @@map("admin_users")
}
```

### Emit the contract

After creating/modifying the contract:
```bash
npm run prisma:emit
```

### Initialize PostgreSQL database

This generates the Prisma runtime artifacts. If this is a new/empty database:

```bash
npm run prisma:db-init
```

### Update database

This generates the Prisma runtime artifacts when updating an existing database.

```bash
npm run prisma:db-update
```

The Prisma 8 workflow is essentially:
```angular2html
contract.prisma
↓
contract emit
↓
generated Prisma client
```
The contract must be emitted before database operations such as migration planning.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Seed a super admin

For development/testing, seed the first super admin (requires `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env`):

```bash
$ npm run seed:admin
```

## Swagger documentation

To view the swagger documentation, navigate to http://localhost:3001/api/docs (locally).
You will first have the project running locally.

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Docker / docker compose

A multi-stage `Dockerfile` and `docker-compose.yml` are included. The compose stack runs the API plus its own PostgreSQL (`dashboard-postgres`, exposed on host port `5433` by default):

```bash
$ docker compose up --build
```

The app healthcheck hits `http://localhost:3001/api/v1/health`.

## Environment variables

See `.env.example` for the full list. Key variables:

```env
# Application
NODE_ENV=development
PORT=3001
DASHBOARD_FRONTEND_URL=http://localhost:4300

# Dashboard PostgreSQL DB (read/write)
DATABASE_URL="postgresql://kodipoint_dashboard:***@localhost:5432/kodipoint_dashboard"

# Core kodipoint-nest-api PostgreSQL DB (read-only role: SELECT only!)
CORE_DATABASE_URL="postgresql://kodipoint_readonly:***@localhost:5432/kodipoint"

# Redis (shared cache + Pub/Sub)
REDIS_URL="redis://localhost:6379"

# RabbitMQ (shared broker + Management HTTP API)
RABBITMQ_URL="amqp://kodipoint:***@localhost:5672"
RABBITMQ_MGMT_URL="http://localhost:15672"
RABBITMQ_MGMT_USER="kodipoint"
RABBITMQ_MGMT_PASS="***"

# Core API internal service-to-service communication
CORE_API_URL="http://localhost:3000"
CORE_INTERNAL_SERVICE_KEY="replace-with-a-long-random-shared-secret"

# Admin JWT auth
JWT_SECRET="replace-with-a-long-random-admin-jwt-secret"
JWT_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# Admin Google OAuth 2.0 (separate client/callback from kodipoint-nest-api)
ADMIN_GOOGLE_CLIENT_ID="your_admin_google_client_id_here"
ADMIN_GOOGLE_CLIENT_SECRET="your_admin_google_client_secret_here"
ADMIN_GOOGLE_CALLBACK_URL="http://localhost:3001/api/v1/auth/google/redirect"
# Optional comma-separated list of allowed Workspace domains
ADMIN_GOOGLE_ALLOWED_DOMAINS=""

# Data retention window (days) for health/queue snapshots and activity events
RETENTION_DAYS=30
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Caleb Nasio](mailto:calebnasio@proton.me)
- Profile - [linkedin.com/in/caleb-nasio/](https://www.linkedin.com/in/caleb-nasio/)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
