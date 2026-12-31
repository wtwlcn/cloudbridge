# 云桥平台（CloudBridge）

面向香港、澳门与粤港澳大湾区中学生的航空航天长期问答平台 · 北京航空航天大学湾区启航实践队

> 一个让中学生随时提问航空航天问题、由实践队导师团持续回答的线上平台：浏览地图与知识页无需登录，注册后即可提问；所有问题先审后发；提问分布实时显示在**香港 18 区、澳门 8 个分区、广东 21 个地级市（含粤港澳大湾区内地九市）**地图上；同时提供简繁双语的知识中心与可交互的 3D 飞机构造页。

## 功能

- **问答广场**：按地区、分区、话题、状态、关键词筛选与搜索；细线清单式列表；问题详情展示官方回答（Markdown 白名单清洗）与相关问答。
- **学生账号**：用户名 + 密码 + 一次性恢复码（不收集手机号、真实姓名、学校班级；邮箱可选）；注册→登录→提问→「我的提问」查看审核/回答进度与驳回原因；支持注销与找回密码。
- **先审后发**：所有提问经后台人工审核后公开；按信任等级限制每日提问配额；敏感词与疑似个人信息（PII）仅在后台提示，不自动发布。
- **湾区提问地图**：香港 18 区、澳门 7 堂区 + 路氹填海区、广东 21 市真实行政边界；单色系深浅着色（不用彩虹/发光气泡）；分区中心显示本地化地名，悬停查看详情；点击分区筛选问题；SSE 实时推送统计（25 秒心跳）+ 60 秒轮询兜底；支持缩放、移动端地区 Tab 与无障碍列表视图。
- **知识中心**：8 篇简繁双语科普文章（C919、香港国际机场、澳门机场、升力原理、火箭与空间站、北斗/嫦娥/天问、升学与职业、常见 20 问），文章带目录与相关问答。
- **3D 飞机构造与互动页**：可拖动/缩放/拆解的窄体客机模型（18 个可点击部件讲解、视角预设、X 光/剖面模式、襟翼与起落架演示、自动导览）；另有「飞行原理」四个可动手玩的小课堂与「驾驶舱体验」。
- **简体 / 繁体双语**：路径级 `/zh-CN` 与 `/zh-TW`；界面与文章人工双语；用户提问与回答由 OpenCC 自动生成繁体稿并保留原文，繁体页标注「系统自动转换为繁体」。
- **管理后台**（仅简体）：仪表盘（待审核/问答/学生数/趋势/话题分布）、问题审核与回答、知识文章管理、站内公告、学校邀请码（分区自动带入）、学生账号管理、站点设置、审计日志（仅超级管理员）。
- **安全与隐私**：Argon2id 密码哈希；学生 `yq_user` 与管理 `yq_admin` 双 HttpOnly Cookie（JWT）；CSRF 双提交 + Origin 校验；登录失败锁定与 IP 限流；写操作审计日志；IP 仅存加盐哈希；不接入第三方追踪。

## 页面截图

| 首页（三地地图） | 湾区提问地图 |
| --- | --- |
| ![首页](docs/screenshots/home-1440.png) | ![地图](docs/screenshots/map-1440.png) |
| **知识中心** | **文章页** |
| ![知识中心](docs/screenshots/knowledge-1440.png) | ![文章](docs/screenshots/article-1440.png) |
| **3D 飞机构造** | **飞行原理** |
| ![3D 飞机构造](docs/screenshots/aircraft-1440.png) | ![飞行原理](docs/screenshots/principles-1440.png) |
| **驾驶舱体验** | **移动端知识中心（390px）** |
| ![驾驶舱](docs/screenshots/cockpit-1440.png) | ![移动端](docs/screenshots/knowledge-390.png) |

## 技术栈

- 前端：Vue 3 + TypeScript + Vite + Vue Router + Pinia + vue-i18n + ECharts 5（按需引入）+ Three.js 0.170.0 + opencc-js
- 后端：NestJS 11 + Prisma 6 + MySQL 8.4；Zod 共享契约（`@yunqiao/shared`）
- 实时：SSE（`EventSource`）+ 60 秒轮询兜底
- 部署：Docker Compose + Nginx（阿里云香港 ECS 建议；SSE 关闭 `proxy_buffering` 并延长超时）

## 仓库结构

```text
packages/shared/   前后端共用契约：枚举、分区字典（HK 18 区 / MO 8 分区 / 广东 21 市）、Zod schema、DTO 类型
apps/api/          NestJS 后端（认证、问答、审核、回答、知识文章、公告、邀请码、统计、SSE、后台）
  prisma/          schema、迁移、种子（分区、设置、敏感词、管理员、8 篇双语文章、39 条示例问答）
apps/web/          Vue 3 前端（公开站 + 管理后台）
  src/legacy/      从自研「航空科普互动站」移植的 3D / 互动模块（样式作用域隔离）
  src/assets/geo/  香港、澳门、广东边界 GeoJSON
scripts/           本地便携 MySQL、地图边界生成、语言包检查、E2E 冒烟与浏览器验收脚本
deploy/            docker-compose、nginx、备份与发布脚本、部署手册
docs/              网站建设详细规划、简要计划书、地图数据来源与许可、截图
```

## 本地开发

环境要求：Node.js ≥ 22、pnpm 10、MySQL 8.4（或使用下方便携版 MySQL 脚本，Windows 无需管理员权限）。

```bash
cp .env.example .env      # 把所有 CHANGE_ME 换成自己的值；PUBLIC_ORIGIN / ADMIN_ORIGIN 与前端端口一致

# 方式 A：已有 MySQL 8.4 —— 在 .env 配置 DATABASE_URL，并建好对应数据库与用户
# 方式 B：Windows 便携版 MySQL（运行目录在 %LOCALAPPDATA%\yunqiao-mysql，纯 ASCII 路径）
node scripts/local-mysql.mjs download   # 整包约 248MB（服务器不支持断点续传）
node scripts/local-mysql.mjs init
node scripts/local-mysql.mjs start
node scripts/local-mysql.mjs createdb

pnpm install
pnpm db:generate && pnpm db:migrate && pnpm db:seed
pnpm build
pnpm --filter @yunqiao/api start        # API :3000（读取根目录 .env）
pnpm --filter @yunqiao/web dev          # Web :4180（Vite 代理 /api → 3000）
```

- 打开 http://127.0.0.1:4180/zh-CN/ ；后台入口 http://127.0.0.1:4180/admin/login ，初始账号取 `.env` 的 `ADMIN_INIT_USERNAME` / `ADMIN_INIT_PASSWORD`。
- 本机 5173 等端口可能被 Windows 保留，前端默认 **4180**；换端口时同步修改 `.env` 的 `PUBLIC_ORIGIN` / `ADMIN_ORIGIN`（否则 Origin 校验会拒绝写请求）。
- 关闭数据库：`node scripts/local-mysql.mjs stop`；卸载：删除 `%LOCALAPPDATA%\yunqiao-mysql`。

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `pnpm build` | shared → api → web 依次构建 |
| `pnpm typecheck` / `pnpm lint` / `pnpm format` | 类型检查 / ESLint / Prettier |
| `pnpm test` | 后端单测与共享契约校验（39 项） |
| `pnpm i18n:check` | 简繁语言包 key 对齐检查（470 key） |
| `node scripts/smoke-e2e.mjs` | 接口级端到端冒烟：注册→提问→审核→回答→统计→配额→清理（21 项，需 API 运行） |
| `node scripts/verify/round3-pages.mjs` | 浏览器验收：知识中心、文章、3D、繁体、移动端（31 项） |
| `node scripts/verify/full-e2e.mjs` | 浏览器全流程：注册→提问→审核→回答→地图→驳回→守卫→清理（31 项） |
| `node scripts/prepare-geo.mjs <raw.geojson> <out.geojson> [tolerance]` | 规范化并简化香港 18 区官方边界 |
| `node scripts/build-mo-geo.mjs` | 拉取公开源并生成澳门 8 分区边界（GCJ-02 → WGS84） |
| `node scripts/build-gd-geo.mjs` | 拉取公开源并生成广东 21 市边界（GCJ-02 → WGS84 + 简化） |

> 浏览器验收脚本在 Windows 上使用本机 Edge（playwright-core），默认 `YQ_BASE=http://127.0.0.1:4180`，需先启动 MySQL、API 与前端；其他环境可通过环境变量替换浏览器路径。

## 地图数据来源与署名

- 香港 18 区：香港特区政府 DATA.GOV.HK（民政事务总署），数据集 `had_rcd_1634523272907_75218`，官方 WGS84 边界。
- 澳门 8 分区（`820000_full`）与广东 21 市（`440000_full`）：阿里云 DataV.GeoAtlas（数据来源于高德开放平台），已由 GCJ-02 转换为 WGS84；广东边界经 Douglas-Peucker 简化。
- 仅用于科普展示与分区着色，不作为测绘依据；详细说明与许可注意事项见 [`docs/地图数据来源与许可.md`](docs/地图数据来源与许可.md)。

## 部署

部署产物在 [`deploy/`](deploy/README.md)：Docker Compose（MySQL + API + Nginx）、HTTPS（acme.sh）、每日数据库备份、阿里云香港 ECS 上线与回滚手册。上线前请完成：替换 `.env` 中全部 `CHANGE_ME`、配置域名与 HTTPS、按需填写 Turnstile 与 SMTP。

## 文档

- [`docs/云桥平台-网站建设详细规划.md`](docs/云桥平台-网站建设详细规划.md)：需求、页面、视觉与交互规范、数据模型、接口、里程碑与验收
- [`docs/云桥平台-简要计划书.md`](docs/云桥平台-简要计划书.md)：面向团队的非技术介绍
- [`docs/地图数据来源与许可.md`](docs/地图数据来源与许可.md)：三地边界数据来源、坐标转换与署名
- [`DESIGN.md`](DESIGN.md) / [`PRODUCT.md`](PRODUCT.md)：设计基线与产品定义
- [`deploy/README.md`](deploy/README.md)：ECS 上线、备份恢复与发布流程

## 版权说明

本项目为北京航空航天大学湾区启航实践队公益科普项目，代码、文档与示例内容版权归实践队所有。引用的地图边界数据版权归原发布机构（香港特区政府、阿里云 DataV.GeoAtlas / 高德开放平台）所有，使用时应保留署名。
