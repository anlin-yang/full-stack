#!/usr/bin/env bash
set -euo pipefail

project_dir="${PROJECT_DIR:-/opt/fullstack}"
compose_file="$project_dir/deploy/compose/compose.production.yaml"
env_file="$project_dir/deploy/compose/.env.production"
previous_file="$project_dir/deploy/compose/.env.previous"

dotenv_quote() {
  local value="$1"
  if [[ "$value" == *$'\n'* || "$value" == *$'\r'* ]]; then
    echo "生产配置值不能包含换行符" >&2
    return 1
  fi
  value="${value//\\/\\\\}"
  value="${value//\'/\\\'}"
  printf "'%s'" "$value"
}

render_env_file() {
  local temp_file
  temp_file="$(mktemp "${env_file}.tmp.XXXXXX")"
  chmod 600 "$temp_file"
  {
    printf 'API_IMAGE=%s\n' "$(dotenv_quote "$API_IMAGE")"
    printf 'WEB_IMAGE=%s\n' "$(dotenv_quote "$WEB_IMAGE")"
    printf 'APP_VERSION=%s\n' "$(dotenv_quote "$APP_VERSION")"
    printf 'DB_URL=%s\n' "$(dotenv_quote "$DB_URL")"
    printf 'DB_USERNAME=%s\n' "$(dotenv_quote "$DB_USERNAME")"
    printf 'DB_PASSWORD=%s\n' "$(dotenv_quote "$DB_PASSWORD")"
    printf 'SESSION_COOKIE_SECURE=%s\n' "$(dotenv_quote "$SESSION_COOKIE_SECURE")"
  } > "$temp_file"
  mv "$temp_file" "$env_file"
  chmod 600 "$env_file"
}

SESSION_COOKIE_SECURE="${SESSION_COOKIE_SECURE:-true}"
if [[ "$SESSION_COOKIE_SECURE" != "true" && "$SESSION_COOKIE_SECURE" != "false" ]]; then
  echo "SESSION_COOKIE_SECURE 必须是 true 或 false" >&2
  exit 1
fi

runtime_variables=(API_IMAGE WEB_IMAGE APP_VERSION DB_URL DB_USERNAME DB_PASSWORD SESSION_COOKIE_SECURE)
missing_variables=()
for variable_name in "${runtime_variables[@]}"; do
  if [[ -z "${!variable_name:-}" ]]; then
    missing_variables+=("$variable_name")
  fi
done

cd "$project_dir"
install -d -m 0755 "$project_dir/acme-webroot/.well-known/acme-challenge"
if [[ -f "$env_file" ]]; then
  cp -p "$env_file" "$previous_file"
  chmod 600 "$previous_file"
fi

if (( ${#missing_variables[@]} == 0 )); then
  render_env_file
elif [[ ! -f "$env_file" ]]; then
  printf '无法创建生产配置，缺少：%s\n' "${missing_variables[*]}" >&2
  exit 1
elif [[ -n "${API_IMAGE:-}" || -n "${WEB_IMAGE:-}" || -n "${APP_VERSION:-}" ]]; then
  if [[ -z "${API_IMAGE:-}" || -z "${WEB_IMAGE:-}" || -z "${APP_VERSION:-}" ]]; then
    echo "手动更新镜像时必须同时设置 API_IMAGE、WEB_IMAGE 和 APP_VERSION" >&2
    exit 1
  fi
  sed -i.bak "s|^API_IMAGE=.*|API_IMAGE=$API_IMAGE|" "$env_file"
  sed -i.bak "s|^WEB_IMAGE=.*|WEB_IMAGE=$WEB_IMAGE|" "$env_file"
  sed -i.bak "s|^APP_VERSION=.*|APP_VERSION=$APP_VERSION|" "$env_file"
  rm -f "$env_file.bak"
fi

docker compose --env-file "$env_file" -f "$compose_file" pull
docker compose --env-file "$env_file" -f "$compose_file" run --rm --no-deps --entrypoint sh web -ec \
  'test -s /etc/letsencrypt/live/anlinyang.com/fullchain.pem && test -s /etc/letsencrypt/live/anlinyang.com/privkey.pem'
docker compose --env-file "$env_file" -f "$compose_file" up -d --no-deps api

container_id="$(docker compose --env-file "$env_file" -f "$compose_file" ps -q api)"
for _ in {1..30}; do
  health="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container_id")"
  if [[ "$health" == "healthy" ]]; then
    docker compose --env-file "$env_file" -f "$compose_file" run --rm --no-deps --entrypoint nginx web -t
    docker compose --env-file "$env_file" -f "$compose_file" up -d --no-deps web
    for _ in {1..15}; do
      if curl --fail --silent --show-error --noproxy '*' \
        --resolve anlinyang.com:443:127.0.0.1 \
        --max-time 5 https://anlinyang.com/actuator/health >/dev/null; then
        echo "发布成功：$(grep '^APP_VERSION=' "$env_file")"
        exit 0
      fi
      sleep 2
    done

    docker compose --env-file "$env_file" -f "$compose_file" logs --tail=200 web >&2
    echo "Web 未在预期时间内通过健康检查，请执行 rollback.sh" >&2
    exit 1
  fi
  if [[ "$health" == "unhealthy" || "$health" == "exited" ]]; then
    break
  fi
  sleep 5
done

docker compose --env-file "$env_file" -f "$compose_file" logs --tail=200 api >&2
echo "新版本未通过健康检查，请执行 rollback.sh" >&2
exit 1
