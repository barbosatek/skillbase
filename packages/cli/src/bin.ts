#!/usr/bin/env node
import readline from 'node:readline/promises';
import { runCli } from './commands/runCli.js';
import { launchTui } from './tui/launchTui.js';

async function confirmInTerminal(prompt: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    const answer = await rl.question(prompt);
    return /^y(?:es)?$/i.test(answer.trim());
  } finally {
    rl.close();
  }
}

const isTTY = Boolean(process.stdout.isTTY && process.stdin.isTTY);
const exitCode = await runCli(process.argv.slice(2), {
  isTTY,
  launchTui,
  confirm: confirmInTerminal,
});
// Set exitCode instead of calling process.exit() so large piped stdout (>64 KB) flushes completely.
process.exitCode = exitCode;
