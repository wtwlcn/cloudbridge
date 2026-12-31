#!/usr/bin/env node
/**
 * 本地开发用便携版 MySQL 8.4（Windows，无需管理员权限、不写注册表）。
 * 目录都在 .local/ 下（已 gitignore），删掉目录即卸载。
 *
 * 用法：
 *   node scripts/local-mysql.mjs download   # 断点续传下载 zip（约 260MB）
 *   node scripts/local-mysql.mjs init       # 解压 + 初始化数据目录
 *   node scripts/local-mysql.mjs start      # 后台启动（仅监听 127.0.0.1:3306）
 *   node scripts/local-mysql.mjs createdb   # 建库建用户（读取根目录 .env）
 *   node scripts/local-mysql.mjs status     # 健康检查
 *   node scripts/local-mysql.mjs stop       # 关闭
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// MySQL 在 Windows 上无法处理含中文/空格的路径（仓库路径恰好两者都有），
// 所以运行时文件放在纯 ASCII 的 %LOCALAPPDATA%\yunqiao-mysql 下，可用 YQ_LOCAL_MYSQL_DIR 覆盖。
const LOCAL =
  process.env.YQ_LOCAL_MYSQL_DIR ??
  join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'yunqiao-mysql');
const ZIP = join(LOCAL, 'mysql-8.4.3-winx64.zip');
const BASEDIR = join(LOCAL, 'mysql');
const DATADIR = join(LOCAL, 'mysql-data');
const INI = join(LOCAL, 'my.ini');
const MYSQLD = join(BASEDIR, 'bin', 'mysqld.exe');
const MYSQL = join(BASEDIR, 'bin', 'mysql.exe');
const PORT = Number(process.env.LOCAL_MYSQL_PORT ?? 3306);
const DOWNLOAD_URL =
  'https://dev.mysql.com/get/Downloads/MySQL-8.4/mysql-8.4.3-winx64.zip';

const cmd = process.argv[2] ?? 'status';

function run(bin, args, options = {}) {
  const result = spawnSync(bin, args, { stdio: 'inherit', shell: false, ...options });
  if (result.status !== 0) {
    throw new Error(`命令失败：${bin} ${args.join(' ')}`);
  }
  return result;
}

function readEnv() {
  const envPath = join(ROOT, '.env');
  if (!existsSync(envPath)) throw new Error('缺少根目录 .env，请先从 .env.example 复制');
  const env = {};
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx > 0) env[trimmed.slice(0, idx)] = trimmed.slice(idx + 1);
  }
  return env;
}

function writeIni() {
  const content = [
    '[mysqld]',
    `basedir="${BASEDIR.replace(/\\/g, '/')}"`,
    `datadir="${DATADIR.replace(/\\/g, '/')}"`,
    `port=${PORT}`,
    'bind-address=127.0.0.1',
    'character-set-server=utf8mb4',
    'collation-server=utf8mb4_0900_ai_ci',
    "default-time-zone='+00:00'",
    // 不要加 skip-name-resolve：否则 root@localhost 的初始账号无法从 127.0.0.1 连上
    'max_connections=100',
    '',
    '[client]',
    `port=${PORT}`,
    '',
  ].join('\n');
  writeFileSync(INI, content, 'utf8');
}

async function download() {
  mkdirSync(LOCAL, { recursive: true });
  // 注意：dev.mysql.com 的下载跳转不支持 Range（始终返回 200 全量），
  // 所以不能断点续传，中断后只能整包重下，避免拼出损坏的 zip。
  console.log(`下载（整包，约 248MB）：${DOWNLOAD_URL}`);
  run('curl', ['-L', '-o', ZIP, DOWNLOAD_URL]);
}

function init() {
  if (!existsSync(ZIP)) throw new Error(`缺少 ${ZIP}，先执行：node scripts/local-mysql.mjs download`);
  if (!existsSync(BASEDIR)) {
    console.log('解压中……');
    // Git Bash 自带的 GNU tar 会把 D:\... 当成远程主机，改用 Windows 自带的 bsdtar
    const winTar = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
    if (existsSync(winTar)) {
      run(winTar, ['-xf', ZIP, '-C', LOCAL]);
    } else {
      run('cmd', ['/c', 'tar', '-xf', ZIP, '-C', LOCAL]);
    }
    // 解压出来的目录名是 mysql-8.4.3-winx64，改成 mysql 方便引用
    const extracted = join(LOCAL, 'mysql-8.4.3-winx64');
    if (existsSync(extracted)) run('cmd', ['/c', 'move', extracted, BASEDIR]);
  }
  mkdirSync(DATADIR, { recursive: true });
  writeIni();
  if (!existsSync(join(DATADIR, 'mysql'))) {
    console.log('初始化数据目录（root 无密码，仅本机可连）……');
    run(MYSQLD, ['--defaults-file=' + INI, '--initialize-insecure']);
  } else {
    console.log('数据目录已存在，跳过初始化');
  }
}

function start() {
  if (!existsSync(MYSQLD)) throw new Error('尚未初始化，先执行 init');
  writeIni();
  console.log(`启动 MySQL（127.0.0.1:${PORT}），日志：${join(LOCAL, 'mysqld.log')}`);
  const child = spawn(MYSQLD, ['--defaults-file=' + INI], {
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  console.log('已在后台启动；用 `node scripts/local-mysql.mjs status` 确认就绪');
}

function createdb() {
  const env = readEnv();
  const db = env.MYSQL_DATABASE ?? 'yunqiao';
  const user = env.MYSQL_USER ?? 'yunqiao';
  const password = env.MYSQL_PASSWORD;
  if (!password || password === 'CHANGE_ME') {
    throw new Error('请先把根目录 .env 里的 MYSQL_PASSWORD 改成真实密码');
  }
  const sql = [
    `CREATE DATABASE IF NOT EXISTS \`${db}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;`,
    `CREATE USER IF NOT EXISTS '${user}'@'%' IDENTIFIED BY '${password}';`,
    `ALTER USER '${user}'@'%' IDENTIFIED BY '${password}';`,
    `GRANT ALL PRIVILEGES ON \`${db}\`.* TO '${user}'@'%';`,
    'FLUSH PRIVILEGES;',
  ].join(' ');
  run(MYSQL, ['-h', '127.0.0.1', '-P', String(PORT), '-u', 'root', '-e', sql]);
  console.log(`已创建数据库 ${db} 与用户 ${user}`);
}

function status() {
  if (!existsSync(MYSQL)) throw new Error('尚未初始化');
  const result = spawnSync(MYSQL, [
    '-h',
    '127.0.0.1',
    '-P',
    String(PORT),
    '-u',
    'root',
    '-e',
    'SELECT VERSION();',
  ]);
  if (result.status === 0) {
    console.log(String(result.stdout));
    console.log('MySQL 运行中');
  } else {
    console.log('MySQL 未运行或尚未就绪');
    process.exitCode = 1;
  }
}

function stop() {
  if (!existsSync(MYSQL)) return;
  run(MYSQL, ['-h', '127.0.0.1', '-P', String(PORT), '-u', 'root', '-e', 'SHUTDOWN;'], {
    stdio: 'ignore',
  });
  console.log('已请求关闭');
}

const actions = { download, init, start, createdb, status, stop };
try {
  const action = actions[cmd];
  if (!action) {
    console.error(`未知子命令：${cmd}`);
    process.exit(1);
  }
  await action();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
