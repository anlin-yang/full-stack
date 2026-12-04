.PHONY: help bootstrap infra-up infra-down dev-api dev-web test test-api test-web build compose-build check-boundaries

help:
	@awk 'BEGIN {FS = ":.*## "; print "可用命令:"} /^[a-zA-Z_-]+:.*## / {printf "  %-18s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

bootstrap: ## 安装前端依赖并检查本机工具
	./deploy/scripts/check-prerequisites.sh
	corepack enable
	cd clients && pnpm install --frozen-lockfile

infra-up: ## 启动本地 MySQL
	docker compose up -d --wait mysql

infra-down: ## 停止本地基础设施
	docker compose down

dev-api: ## 启动后端（需要先执行 infra-up）
	cd server && ./mvnw spring-boot:run

dev-web: ## 启动前端（clients/apps/admin）
	cd clients && pnpm dev

test: check-boundaries test-api test-web ## 执行边界校验与全部测试

test-api: ## 执行后端测试（含 Testcontainers）
	cd server && ./mvnw verify

test-web: ## 执行前端检查、测试和构建
	cd clients && pnpm check

build: ## 构建前后端生产产物
	cd server && ./mvnw -DskipTests package
	cd clients && pnpm build

compose-build: ## 验证生产镜像可构建
	docker buildx build --platform linux/amd64 --load --tag fullstack-api:local-validation server
	docker buildx build --platform linux/amd64 --load --file clients/apps/admin/Dockerfile --tag fullstack-web:local-validation .

check-boundaries: ## 校验前端模块边界规则（无需额外依赖）
	node scripts/check-boundaries.mjs
