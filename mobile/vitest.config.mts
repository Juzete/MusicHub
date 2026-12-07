import {defineConfig} from 'vitest/config';

/**
 * Vitest используется только для чистого домена (`src/domain/**`), без React Native.
 * Компонентные тесты остаются на Jest + RNTL — см. ADR-0006.
 *
 * `pool: 'threads'` — не производительность, а совместимость: в песочнице агента (и в этом
 * окружении) `child_process.fork` запрещён (`spawn EPERM`), см. docs/environment.md. Потоки
 * работают и внутри песочницы, и вне её.
 */
export default defineConfig({
  test: {
    include: ['src/domain/**/*.test.ts'],
    environment: 'node',
    pool: 'threads',
    passWithNoTests: false,
  },
});
