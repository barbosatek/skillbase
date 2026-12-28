import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/extension.ts'],
  format: ['cjs'],
  target: 'node20',
  platform: 'node',
  external: ['vscode'],
  noExternal: ['@skillbase/core'],
  splitting: false,
  sourcemap: true,
  clean: true,
});
