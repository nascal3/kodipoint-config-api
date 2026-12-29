FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run prisma:emit && npm run build

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=build /app/dist ./dist
COPY prisma.config.ts ./
COPY src/prisma/contract.prisma src/prisma/contract.json src/prisma/contract.d.ts ./src/prisma/

USER node
EXPOSE 3001

CMD ["node", "dist/main.js"]
