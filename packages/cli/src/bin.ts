#!/usr/bin/env node
import readline from 'node:readline/promises';
import type { Skill } from '@skillbase/core';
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

async function chooseConflictInTerminal(
  skillName: string,
  candidates: readonly Skill[],
): Promise<string | 'skip'> {
  const uniqueIds = [...new Set(candidates.map((c) => c.qualifiedId))].sort((a, b) =>
    a.localeCompare(b),
  );
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    process.stdout.write(`Conflict on "${skillName}" — choose which copy to enable:\n`);
    uniqueIds.forEach((id, index) => {
      const copy = candidates.find((c) => c.qualifiedId === id);
      const state = copy !== undefined ? ` (${copy.physicalState})` : '';
      process.stdout.write(`  [${index + 1}] ${id}${state}\n`);
    });
    process.stdout.write('  [s] Skip (leave both disabled)\n');
    const answer = (await rl.question('Selection [s]: ')).trim().toLowerCase();
    const numeric = Number.parseInt(answer, 10);
    if (Number.isInteger(numeric) && numeric >= 1 && numeric <= uniqueIds.length) {
      return uniqueIds[numeric - 1]!;
    }
    if (uniqueIds.includes(answer)) {
      return answer;
    }
    return 'skip';
  } finally {
    rl.close();
  }
}

const isTTY = Boolean(process.stdout.isTTY && process.stdin.isTTY);
const exitCode = await runCli(process.argv.slice(2), {
  isTTY,
  launchTui,
  confirm: confirmInTerminal,
  chooseConflict: chooseConflictInTerminal,
});
// Set exitCode instead of calling process.exit() so large piped stdout (>64 KB) flushes completely.
process.exitCode = exitCode;
