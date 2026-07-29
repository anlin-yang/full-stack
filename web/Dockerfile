# syntax=docker/dockerfile:1.7
FROM node:24.16.0-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY web/package.json web/pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm/store pnpm config set store-dir /pnpm/store \
    && pnpm install --frozen-lockfile
COPY web/ .
RUN pnpm build

FROM nginx:1.29.8-alpine
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/dist /usr/share/nginx/html
EXPOSE 80
