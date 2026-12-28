import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runBuildGate } from './build-gate.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.join(rootDir, 'build-levels.json');

function loadConfig() {
  if (!fs.existsSync(configPath)) {
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch {
    return null;
  }
}

function executeCommand(command) {
  const result = spawnSync(command, {
    cwd: rootDir,
    shell: true,
    encoding: 'utf8',
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  if (result.stdout) {
    process.stdout.write(result.stdout);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr);
  }

  const notFound = result.error?.code === 'ENOENT' || result.status === 127;
  return {
    exitCode: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    notFound,
  };
}

const config = loadConfig();
const gateResult = runBuildGate(config, executeCommand);
for (const line of gateResult.messages) {
  console.log(`[build-gate] ${line}`);
}
process.exit(gateResult.exitCode);
