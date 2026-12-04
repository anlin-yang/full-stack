#!/usr/bin/env bash
set -euo pipefail

# 从本地运行中的后端导出 OpenAPI 规范到 contracts/openapi.yaml。
# 用法：先 `make infra-up && make dev-api`，再执行本脚本。

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
output="${1:-$root_dir/contracts/openapi.yaml}"
source_url="${OPENAPI_URL:-http://localhost:8080/v3/api-docs.yaml}"

mkdir -p "$(dirname "$output")"

if ! curl --fail --silent --show-error --max-time 20 "$source_url" --output "$output"; then
  echo "无法获取 $source_url；请确认后端已以 local profile 启动。" >&2
  exit 1
fi

echo "已导出：$output"
echo "提示：类型客户端生成器尚未接入；当前仅支持导出契约，生成链路见 contracts/README.md 的后续计划。"
