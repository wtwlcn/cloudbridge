# 部署与运维手册（阿里云 ECS · 香港地域）

> 本目录只交付部署产物；本地开发验证已完成（见根目录 `README.md` 与 `docs/开发交接说明.md`）。**实际 ECS 上线需由团队按本文手动执行。**

## 0. 组件

```text
deploy/
├─ docker-compose.yml   # db（MySQL 8.4）+ api（NestJS，仅内网 3000）+ web（Nginx，暴露 80/443）
├─ nginx.conf           # HTTPS、SPA 回退、SSE 不缓冲、静态缓存、安全响应头
├─ backup.sh            # 每日 03:00 mysqldump → gzip，本地保留 7 天，可选上传 OSS
├─ deploy.sh            # 备份 → 拉代码 → 构建 → 启动 → 健康检查
└─ certs/               # 放 fullchain.pem / privkey.pem（不入库）
apps/api/Dockerfile     # node:22-bookworm-slim 多阶段；启动时 prisma migrate deploy
apps/web/Dockerfile     # Node 构建 → nginx:1.27-alpine
```

## 1. 首次上线清单

1. **ECS**：阿里云香港地域，Ubuntu 22.04，2 vCPU / 4GB，系统盘 40–60GB，共享带宽 5Mbps，时区 `Asia/Hong_Kong`，加 2GB swap。
   安全组：只开放 80/443；22 仅团队 IP；**不要**开放 3306/3000。
2. **域名**：A 记录指向 ECS 公网 IP，等待解析生效。
3. **Docker**：按官方文档安装 Docker Engine + compose 插件。
4. **代码与环境变量**：
   ```bash
   git clone <repo> /opt/yunqiao && cd /opt/yunqiao
   cp .env.example .env && chmod 600 .env
   ```
   逐项填写，特别注意：
   - `DATABASE_URL` 在 compose 里会被自动覆盖为 `db:3306`，但本地/调试仍用得上
   - 所有 `CHANGE_ME` 换成随机长串（`openssl rand -hex 32`）
   - `PUBLIC_ORIGIN` / `ADMIN_ORIGIN` 改成 `https://你的域名`
   - `ADMIN_INIT_USERNAME` / `ADMIN_INIT_PASSWORD`：初始管理员（首次种子用，之后请改密码）
   - 可选：`SMTP_*`、`TURNSTILE_SECRET_KEY`、`ADMIN_WEBHOOK_URL`
5. **证书**（任选其一）：
   - `acme.sh` DNS-01（阿里云 DNS API），或
   - 阿里云免费 SSL 证书。
   把 `fullchain.pem`、`privkey.pem` 放到 `deploy/certs/`。
6. **修改 `deploy/nginx.conf` 与 compose 中的域名**（`yunqiao.example.com` 占位符）。
7. **首次启动与种子**：
   ```bash
   cd /opt/yunqiao/deploy
   docker compose --env-file ../.env up -d --build db
   # 等 db 健康后，执行迁移与种子（api 容器启动时也会自动 migrate deploy）
   docker compose --env-file ../.env run --rm api pnpm exec prisma migrate deploy
   docker compose --env-file ../.env run --rm api pnpm db:seed
   docker compose --env-file ../.env up -d
   curl -fsS http://127.0.0.1/api/health
   ```
8. **HTTPS 验收**：`curl -I https://域名`、浏览器检查 HSTS 与 CSP；SSL Labs 目标 A。
9. **定时备份**（宿主机 crontab）：
   ```cron
   0 3 * * * /opt/yunqiao/deploy/backup.sh >> /var/log/yunqiao-backup.log 2>&1
   ```
   如需上传 OSS：安装 `ossutil`，在 `.env` 里加 `OSS_BACKUP_BUCKET=...`，并给桶配置 30 天生命周期。
10. **监控**：阿里云 CloudMonitor（CPU/内存/磁盘 80% 告警）+ 站点监控每分钟请求 `https://域名/api/health`，连续 2 次失败告警；告警渠道配置飞书/钉钉 Webhook。
11. **证书续期**：acme.sh 自动续期后执行 `docker compose exec web nginx -s reload`。

## 2. 发布流程（`deploy/deploy.sh`）

```bash
./deploy/deploy.sh main
```

步骤：备份 → `git pull --ff-only` → `docker compose build` → `up -d`（api 启动时自动 `prisma migrate deploy`）→ 健康检查（失败会打印回滚提示）。
发布窗口避开宣讲时段；功能冻结期为出访前 3 天。

## 3. 恢复演练（每月一次，在隔离环境做）

```bash
# 1) 起一个临时库容器（不要动生产 volume）
docker run -d --name yq-restore -e MYSQL_ROOT_PASSWORD=tmp -p 3307:3306 mysql:8.4
# 2) 导入最近备份
gunzip -c backups/yunqiao-YYYYMMDD-HHMMSS.sql.gz | docker exec -i yq-restore mysql -u root -ptmp
# 3) 起一个指向临时库的 api 实例，核对账号数、公开问题数、回答数、统计接口
# 4) 核对完删除临时容器：docker rm -f yq-restore
```

目标：RPO ≤ 24 小时，RTO ≤ 4 小时。演练结果记到 `docs/` 下。

## 4. 常用运维命令

```bash
cd /opt/yunqiao/deploy
docker compose --env-file ../.env ps
docker compose --env-file ../.env logs -f --tail=200 api
docker compose --env-file ../.env restart api
docker compose --env-file ../.env exec db mysql -u root -p -e "SELECT COUNT(*) FROM yunqiao.Question"
```

## 5. 本地已验证 / 未验证

| 项 | 状态 |
|---|---|
| 本地：MySQL 8.4 便携版 + 迁移 + 种子 + API + 前端 + 核心闭环冒烟 | 已验证 |
| `deploy/` 文件语法与路径 | 已按本地目录结构校对 |
| 实际 `docker compose up`（本机无 Docker） | **未验证**，上线时首次执行请留意构建日志 |
| Nginx 配置实机加载 | **未验证**（无 nginx 环境），首次上线用 `nginx -t` 校验 |
| 证书申请与续期、OSS 备份上传 | 文档步骤，未实机执行 |
