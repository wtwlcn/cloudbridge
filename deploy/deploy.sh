#!/usr/bin/env bash
# 发布脚本：备份 → 拉代码 → 构建并启动 → 健康检查。失败时打印回滚建议。
# 用法：./deploy/deploy.sh [分支名，默认 main]
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$DEPLOY_DIR/.." && pwd)"
BRANCH="${1:-main}"

log() { echo "[deploy $(TZ=Asia/Hong_Kong date '+%F %T')] $*"; }

log "1/5 备份数据库"
"$DEPLOY_DIR/backup.sh"

log "2/5 拉取代码（$BRANCH）"
if [ -d "$ROOT_DIR/.git" ]; then
  git -C "$ROOT_DIR" fetch --all --prune
  git -C "$ROOT_DIR" checkout "$BRANCH"
  git -C "$ROOT_DIR" pull --ff-only
else
  log "不是 git 仓库，跳过拉取"
fi

log "3/5 构建镜像"
cd "$DEPLOY_DIR"
docker compose --env-file ../.env build

log "4/5 启动服务（api 启动时会自动执行 prisma migrate deploy）"
docker compose --env-file ../.env up -d

log "5/5 健康检查"
for i in $(seq 1 30); do
  if curl -fsS --max-time 3 http://127.0.0.1/api/health >/dev/null 2>&1; then
    log "健康检查通过"
    docker compose --env-file ../.env ps
    exit 0
  fi
  sleep 2
done

log "健康检查失败。排查：docker compose logs --tail=200 api"
log "回滚建议：git checkout 上一个可用提交后重新执行 ./deploy/deploy.sh，或 docker compose up -d 使用旧镜像"
exit 1
