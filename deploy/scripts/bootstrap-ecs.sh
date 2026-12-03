#!/usr/bin/env bash
set -euo pipefail

deploy_user="${DEPLOY_USER:-fullstack-deploy}"
project_dir="${PROJECT_DIR:-/opt/fullstack}"
public_key="${DEPLOY_PUBLIC_KEY:-}"

usage() {
  cat <<'EOF'
在全新的 Ubuntu 24.04 ECS 上安装生产部署所需的基础环境。

用法：
  sudo DEPLOY_PUBLIC_KEY='ssh-rsa AAAA...' \
    bash bootstrap-ecs.sh

可选环境变量：
  DEPLOY_USER       专用部署用户，默认 fullstack-deploy
  PROJECT_DIR       项目目录，默认 /opt/fullstack
  DEPLOY_PUBLIC_KEY 与 GitHub ECS_SSH_KEY 配对的 SSH 公钥

脚本不会接收或保存 ACR、RDS、GitHub 密码。ACR 登录由发布工作流完成。
EOF
}

if [[ "${1:-}" == "--help" || "${1:-}" == "-h" ]]; then
  usage
  exit 0
fi

if [[ "$EUID" -ne 0 ]]; then
  echo "请以 root 身份运行此脚本（例如 sudo bash bootstrap-ecs.sh）" >&2
  exit 1
fi

if [[ ! -r /etc/os-release ]]; then
  echo "无法识别操作系统：缺少 /etc/os-release" >&2
  exit 1
fi

# shellcheck disable=SC1091
source /etc/os-release
if [[ "${ID:-}" != "ubuntu" || "${VERSION_ID:-}" != "24.04" ]]; then
  echo "仅支持 Ubuntu 24.04，当前为 ${PRETTY_NAME:-unknown}" >&2
  exit 1
fi

architecture="$(dpkg --print-architecture)"
if [[ "$architecture" != "amd64" ]]; then
  echo "仅支持 linux/amd64，当前架构为 $architecture" >&2
  exit 1
fi

if [[ -z "$public_key" ]]; then
  echo "缺少 DEPLOY_PUBLIC_KEY，无法配置 GitHub Actions SSH 登录" >&2
  usage >&2
  exit 1
fi

case "$public_key" in
  ssh-* | ecdsa-*) ;;
  *)
    echo "DEPLOY_PUBLIC_KEY 看起来不是有效的 OpenSSH 公钥" >&2
    exit 1
    ;;
esac

export DEBIAN_FRONTEND=noninteractive
apt-get -o Acquire::Retries=5 update
apt-get install -y ca-certificates curl

install -m 0755 -d /etc/apt/keyrings
curl --fail --silent --show-error --location \
  --retry 5 \
  --retry-delay 2 \
  --retry-all-errors \
  https://download.docker.com/linux/ubuntu/gpg \
  --output /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc

docker_sources="$(mktemp)"
cat > "$docker_sources" <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: ${UBUNTU_CODENAME:-$VERSION_CODENAME}
Components: stable
Architectures: $architecture
Signed-By: /etc/apt/keyrings/docker.asc
EOF
install -m 0644 "$docker_sources" /etc/apt/sources.list.d/docker.sources
rm -f "$docker_sources"

apt-get -o Acquire::Retries=5 update
apt-get install -y \
  docker-ce \
  docker-ce-cli \
  containerd.io \
  docker-buildx-plugin \
  docker-compose-plugin

systemctl enable --now docker

if ! id "$deploy_user" >/dev/null 2>&1; then
  useradd --create-home --shell /bin/bash "$deploy_user"
fi
usermod --append --groups docker "$deploy_user"
passwd --lock "$deploy_user" >/dev/null 2>&1 || true

deploy_home="$(getent passwd "$deploy_user" | cut -d: -f6)"
if [[ -z "$deploy_home" ]]; then
  echo "无法确定部署用户 $deploy_user 的主目录" >&2
  exit 1
fi

install -d -m 0700 -o "$deploy_user" -g "$deploy_user" "$deploy_home/.ssh"
authorized_keys="$deploy_home/.ssh/authorized_keys"
touch "$authorized_keys"
if ! grep -Fqx "$public_key" "$authorized_keys"; then
  printf '%s\n' "$public_key" >> "$authorized_keys"
fi
chown "$deploy_user:$deploy_user" "$authorized_keys"
chmod 0600 "$authorized_keys"

install -d -m 0750 -o "$deploy_user" -g "$deploy_user" "$project_dir"

install -d -m 0755 /etc/fullstack
printf '%s\n' \
  'BOOTSTRAP_VERSION=1' \
  "DEPLOY_USER=$deploy_user" \
  "PROJECT_DIR=$project_dir" \
  "BOOTSTRAPPED_AT=$(date --utc +%Y-%m-%dT%H:%M:%SZ)" \
  > /etc/fullstack/bootstrap.env
chmod 0644 /etc/fullstack/bootstrap.env

docker --version
docker compose version
systemctl is-active --quiet docker

cat <<EOF

ECS 初始化完成。

部署用户：$deploy_user
项目目录：$project_dir

下一步：
1. 在 GitHub production Environment 中把 ECS_HOST 改为新 ECS 公网地址。
2. 把 ECS_USER 改为 $deploy_user。
3. 确保安全组允许 GitHub Runner 连接 SSH，并允许测试所需的 80 端口。
4. 将新 ECS 内网 IP 加入 RDS 白名单。
5. 运行 Release production；工作流会自动登录 ACR、上传部署文件并启动容器。

安全提醒：docker 组成员实际上拥有宿主机 root 级能力。这里使用专用账号隔离日常登录，
但不等于完整的最小权限方案；后续可继续迁移到 rootless Docker 或受限发布服务。
EOF
