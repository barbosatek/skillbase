#!/usr/bin/env node
import { runCli } from './commands/runCli.js';

const exitCode = await runCli(process.argv.slice(2), {
  isTTY: Boolean(process.stdout.isTTY && process.stdin.isTTY),
});
process.exit(exitCode);
