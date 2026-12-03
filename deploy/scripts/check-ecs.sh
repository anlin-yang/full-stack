#!/usr/bin/env bash
set -euo pipefail

project_dir="${PROJECT_DIR:-/opt/fullstack}"
failures=0

pass() {
  printf '✓ %s\n' "$1"
}

fail() {
  printf '✗ %s\n' "$1" >&2
  failures=$((failures + 1))
}

if [[ "$(uname -s)" == "Linux" && "$(uname -m)" == "x86_64" ]]; then
  pass "运行平台为 linux/amd64"
else
  fail "需要 linux/amd64，当前为 $(uname -s)/$(uname -m)"
fi

for command_name in docker curl; do
  if command -v "$command_name" >/dev/null 2>&1; then
    pass "已安装 $command_name"
  else
    fail "缺少 $command_name"
  fi
done

if docker compose version >/dev/null 2>&1; then
  pass "Docker Compose Plugin 可用"
else
  fail "Docker Compose Plugin 不可用"
fi

if docker info >/dev/null 2>&1; then
  pass "当前用户可以访问 Docker Engine"
else
  fail "当前用户无法访问 Docker Engine"
fi

if [[ -d "$project_dir" && -w "$project_dir" ]]; then
  pass "项目目录可写：$project_dir"
else
  fail "项目目录不存在或不可写：$project_dir"
fi

if (( failures > 0 )); then
  printf '\nECS 前置检查发现 %d 个问题。\n' "$failures" >&2
  exit 1
fi

printf '\nECS 部署前置检查通过。\n'
