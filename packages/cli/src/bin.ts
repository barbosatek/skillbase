#!/usr/bin/env node
import { runCli } from './commands/runCli.js';
import { launchTui } from './tui/launchTui.js';

const exitCode = await runCli(process.argv.slice(2), {
  isTTY: Boolean(process.stdout.isTTY && process.stdin.isTTY),
  launchTui,
});
process.exit(exitCode);
