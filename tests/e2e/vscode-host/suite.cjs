'use strict';

const assert = require('node:assert/strict');
const vscode = require('vscode');

async function run() {
  const ext = vscode.extensions.getExtension('barbosatek.skillbase-vscode');
  assert.ok(ext, 'Expected barbosatek.skillbase-vscode extension to be loaded in Extension Host');
  await ext.activate();
  assert.equal(ext.isActive, true, 'Expected extension to be active');

  const commands = await vscode.commands.getCommands(true);
  for (const expectedCmd of [
    'skillbase.refresh',
    'skillbase.filterInvocation',
    'skillbase.pickGroupMode',
    'skillbase.showAttentionItems',
    'skillbase.viewNamespaceGuide',
    'skillbase.groupByScope',
    'skillbase.groupByNamespace',
  ]) {
    assert.ok(
      commands.includes(expectedCmd),
      `Expected command "${expectedCmd}" to be registered in VS Code`,
    );
  }

  await vscode.commands.executeCommand('skillbase.refresh');
  await vscode.commands.executeCommand('skillbase.groupByScope');
  await vscode.commands.executeCommand('skillbase.groupByNamespace');
}

module.exports = { run };
