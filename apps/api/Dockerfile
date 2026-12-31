# NestJS API 镜像。构建上下文是仓库根（见 deploy/docker-compose.yml）。
FROM node:22-bookworm-slim AS build

WORKDIR /repo
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY apps/api apps/api

RUN pnpm --filter @yunqiao/shared build \
 && pnpm --filter @yunqiao/api exec prisma generate \
 && pnpm --filter @yunqiao/api build

FROM node:22-bookworm-slim AS runtime

WORKDIR /repo
RUN corepack enable \
 && corepack prepare pnpm@10.34.10 --activate

# 为了保持 pnpm 的符号链接结构，整份复制构建结果（含 prisma CLI 与根 node_modules）
COPY --from=build /repo /repo

WORKDIR /repo/apps/api
ENV NODE_ENV=production

EXPOSE 3000

# 启动前执行迁移（幂等）；种子只在首次手动执行：pnpm db:seed
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/main.js"]
