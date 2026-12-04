# syntax=docker/dockerfile:1.7
# 构建上下文是仓库根目录：docker build -f clients/apps/admin/Dockerfile .
FROM node:24.16.0-alpine AS build
WORKDIR /workspace
RUN corepack enable

# 先只拷贝各 workspace 的清单，让依赖层独立缓存
COPY clients/pnpm-workspace.yaml clients/package.json clients/pnpm-lock.yaml ./
COPY clients/apps/admin/package.json apps/admin/
COPY clients/packages/api-client/package.json packages/api-client/
COPY clients/packages/config/package.json packages/config/
COPY clients/packages/shared-types/package.json packages/shared-types/
COPY clients/packages/utils/package.json packages/utils/

RUN --mount=type=cache,target=/pnpm/store pnpm config set store-dir /pnpm/store \
    && pnpm install --frozen-lockfile

COPY clients/ .
RUN pnpm --filter @fullstack/admin build

FROM nginx:1.29.8-alpine
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/admin/dist /usr/share/nginx/html
EXPOSE 80
