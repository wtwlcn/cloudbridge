import 'reflect-metadata';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import { Logger } from '@nestjs/common';
import { createApp } from './app.factory';

// 仓库根目录的 .env 是唯一配置来源（apps/api 与 apps/web 共用）。
config({ path: resolve(process.cwd(), '../../.env') });
config({ path: resolve(process.cwd(), '.env'), override: false });

async function bootstrap(): Promise<void> {
  const app = await createApp();
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  new Logger('Bootstrap').log(`云桥 API 已启动：http://127.0.0.1:${port}/api/health`);
}

void bootstrap();
