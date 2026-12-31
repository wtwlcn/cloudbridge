#!/usr/bin/env bash
# 每日备份：mysqldump --single-transaction → gzip → 本地保留 7 天；配置了 OSS 时再上传（保留 30 天由 OSS 生命周期规则管理）。
# 宿主机 cron（香港时间 03:00）：0 3 * * * /opt/yunqiao/deploy/backup.sh >> /var/log/yunqiao-backup.log 2>&1
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$DEPLOY_DIR/.." && pwd)"
BACKUP_DIR="${BACKUP_DIR:-$ROOT_DIR/backups}"
KEEP_DAYS="${KEEP_DAYS:-7}"
STAMP="$(TZ=Asia/Hong_Kong date +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/yunqiao-$STAMP.sql.gz"

mkdir -p "$BACKUP_DIR"

# 从根 .env 读库名与 root 密码
set -a
# shellcheck disable=SC1090
source "$ROOT_DIR/.env"
set +a

cd "$DEPLOY_DIR"
docker compose --env-file ../.env exec -T db \
  mysqldump -u root -p"${MYSQL_ROOT_PASSWORD}" \
  --single-transaction --routines --triggers --default-character-set=utf8mb4 \
  "${MYSQL_DATABASE:-yunqiao}" | gzip -9 > "$FILE"

# 校验备份文件不是空壳
if [ ! -s "$FILE" ] || ! gzip -t "$FILE"; then
  echo "[backup] 备份文件无效：$FILE" >&2
  exit 1
fi

find "$BACKUP_DIR" -name 'yunqiao-*.sql.gz' -mtime +"$KEEP_DAYS" -delete

# 可选：上传阿里云 OSS（需要 ossutil 与 OSS_BACKUP_BUCKET 环境变量）
if command -v ossutil >/dev/null 2>&1 && [ -n "${OSS_BACKUP_BUCKET:-}" ]; then
  ossutil cp -f "$FILE" "oss://${OSS_BACKUP_BUCKET}/db/" >/dev/null
  echo "[backup] 已上传 OSS：$FILE"
fi

echo "[backup] 完成：$FILE（$(du -h "$FILE" | cut -f1)）"
