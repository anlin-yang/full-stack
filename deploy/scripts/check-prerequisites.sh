#!/usr/bin/env bash
set -euo pipefail

failures=0

require() {
  local command_name="$1"
  local hint="$2"
  if command -v "$command_name" >/dev/null 2>&1; then
    printf "✓ %-10s %s\n" "$command_name" "$("$command_name" --version 2>&1 | head -n 1)"
  else
    printf "✗ %-10s %s\n" "$command_name" "$hint"
    failures=$((failures + 1))
  fi
}

require git "请先安装 Git"
require java "请安装 Eclipse Temurin JDK 21"
require node "请安装 Node.js 24 LTS"
require corepack "Node.js 安装应包含 Corepack"
require docker "请安装并启动 Docker Desktop"

if command -v java >/dev/null 2>&1; then
  java_major="$(java -version 2>&1 | awk -F '[\".]' '/version/ {print $2; exit}')"
  if [[ "$java_major" != "21" ]]; then
    printf "✗ java       需要 JDK 21，当前为 %s\n" "${java_major:-unknown}"
    failures=$((failures + 1))
  fi
fi

if command -v docker >/dev/null 2>&1 && ! docker info >/dev/null 2>&1; then
  printf "✗ docker     Docker Desktop 尚未启动\n"
  failures=$((failures + 1))
fi

if (( failures > 0 )); then
  printf "\n环境检查发现 %d 个问题，安装说明：docs/local-development.md\n" "$failures"
  exit 1
fi

printf "\n本机工具检查通过。\n"
