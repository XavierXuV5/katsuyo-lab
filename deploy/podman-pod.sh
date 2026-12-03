#!/usr/bin/env bash
# 无需 docker-compose / podman-compose，纯原生 Podman Pod 部署示例：
# 将 Katsuyo Lab 与 CLIProxyAPI (CPA) 放在同一个 Pod 内，共享 127.0.0.1 回环网络，
# CPA 无需对外暴露端口，仅对外暴露 Katsuyo Lab 的 3000 端口（再由 Nginx/Caddy 反代 HTTPS）。

set -euo pipefail

POD_NAME="katsuyo-pod"
CPA_API_KEY="${AI_PROVIDER_API_KEY:-change-me-cpa-key}"
CPA_DEFAULT_MODEL="${AI_DEFAULT_MODEL:-gpt-5.3-codex}"

# 1. 构建 Katsuyo Lab 镜像
podman build -t katsuyolab:latest -f Containerfile .

# 2. 若已存在同名 Pod 则重建
podman pod rm -f "${POD_NAME}" >/dev/null 2>&1 || true
podman pod create --name "${POD_NAME}" -p 3000:3000

# 3. 启动 CLIProxyAPI (CPA) 容器（同 Pod 内通过 127.0.0.1:8317 通信）
podman run -d \
  --pod "${POD_NAME}" \
  --name katsuyo-cpa \
  --restart unless-stopped \
  -v ./cpa-config.yaml:/CLIProxyAPI/config.yaml:ro,Z \
  -v ./cpa-auth:/root/.cli-proxy-api:Z \
  eceasy/cli-proxy-api:latest

# 4. 启动 Katsuyo Lab 容器（密钥仅注入容器环境变量）
podman run -d \
  --pod "${POD_NAME}" \
  --name katsuyolab-web \
  --restart unless-stopped \
  -e AI_PROVIDER_BASE_URL="http://127.0.0.1:8317/v1" \
  -e AI_PROVIDER_API_KEY="${CPA_API_KEY}" \
  -e AI_DEFAULT_MODEL="${CPA_DEFAULT_MODEL}" \
  katsuyolab:latest

echo "Pod '${POD_NAME}' started. Visit http://127.0.0.1:3000"
