import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@skillbase/core': path.resolve(rootDir, 'packages/core/src/index.ts'),
      '@skillbase/cli': path.resolve(rootDir, 'packages/cli/src/index.ts'),
      '@skillbase/vscode': path.resolve(rootDir, 'packages/vscode/src/index.ts'),
    },
  },
  test: {
    include: ['tests/integration/**/*.test.ts', 'tests/integration/**/*.test.tsx'],
    environment: 'node',
    passWithNoTests: false,
    testTimeout: 20000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'lcov'],
      include: [
        'scripts/build-gate.mjs',
        'packages/core/src/**/*.ts',
        'packages/cli/src/**/*.ts',
        'packages/cli/src/**/*.tsx',
        'packages/vscode/src/**/*.ts',
      ],
      exclude: [
        '**/index.ts',
        'packages/cli/src/bin.ts',
        'packages/cli/src/tui/launchTui.tsx',
        'packages/vscode/src/extension.ts',
        'packages/vscode/src/vscodeRuntime.ts',
        '**/*.d.ts',
      ],
    },
  },
});
