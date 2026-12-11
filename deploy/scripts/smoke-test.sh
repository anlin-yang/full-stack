#!/usr/bin/env bash
set -euo pipefail

base_url="${1:-http://127.0.0.1}"
curl_options=(--fail --silent --show-error)
if [[ -n "${SMOKE_RESOLVE_IP:-}" ]]; then
  if [[ "$base_url" != "https://anlinyang.com" ]]; then
    echo "SMOKE_RESOLVE_IP 只支持 https://anlinyang.com" >&2
    exit 1
  fi
  curl_options+=(--noproxy '*' --resolve "anlinyang.com:443:$SMOKE_RESOLVE_IP")
fi
curl "${curl_options[@]}" "$base_url/actuator/health" >/dev/null
curl "${curl_options[@]}" "$base_url/api/system/status" | grep -q '"status":"UP"'
curl "${curl_options[@]}" "$base_url/" | grep -q '<div id="root"></div>'
echo "冒烟测试通过：$base_url"
