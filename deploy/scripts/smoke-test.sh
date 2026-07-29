#!/usr/bin/env bash
set -euo pipefail

base_url="${1:-http://127.0.0.1}"
curl --fail --silent --show-error "$base_url/actuator/health" >/dev/null
curl --fail --silent --show-error "$base_url/api/system/status" | grep -q '"status":"UP"'
curl --fail --silent --show-error "$base_url/" | grep -q '<div id="root"></div>'
echo "冒烟测试通过：$base_url"
