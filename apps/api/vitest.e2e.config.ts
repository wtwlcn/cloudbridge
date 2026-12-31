import { defineConfig } from 'vitest/config';

/**
 * 集成测试跑在编译产物上：Nest 的依赖注入依赖 tsc 输出的装饰器元数据，
 * 直接用 esbuild 转译 src 会丢元数据，因此先 build 再从 dist 引导应用。
 */
export default defineConfig({
  test: {
    include: ['test/**/*.e2e.ts'],
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
