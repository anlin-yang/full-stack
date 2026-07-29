.PHONY: help bootstrap infra-up infra-down dev-api dev-web test test-api test-web build compose-build

help:
	@awk 'BEGIN {FS = ":.*## "; print "可用命令:"} /^[a-zA-Z_-]+:.*## / {printf "  %-16s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

bootstrap: ## 安装前端依赖并检查本机工具
	./deploy/scripts/check-prerequisites.sh
	corepack enable
	cd web && pnpm install --frozen-lockfile

infra-up: ## 启动本地 MySQL
	docker compose up -d --wait mysql

infra-down: ## 停止本地基础设施
	docker compose down

dev-api: ## 启动后端（需要先执行 infra-up）
	cd api && ./mvnw spring-boot:run

dev-web: ## 启动前端
	cd web && pnpm dev

test: test-api test-web ## 执行全部测试

test-api: ## 执行后端测试（含 Testcontainers）
	cd api && ./mvnw verify

test-web: ## 执行前端检查、测试和构建
	cd web && pnpm check

build: ## 构建前后端生产产物
	cd api && ./mvnw -DskipTests package
	cd web && pnpm build

compose-build: ## 验证生产镜像可构建
	docker compose -f deploy/compose/compose.production.yaml build
