import type * as vscode from 'vscode';
import { SkillBaseService } from '@skillbase/core';
import { activateSkillBaseExtension, type SkillBaseExtensionHandle } from './SkillBaseExtension.js';
import { createRealVsCodeHost } from './vscodeRuntime.js';

let activeHandle: SkillBaseExtensionHandle | null = null;

export function activate(context?: vscode.ExtensionContext): void {
  const host = createRealVsCodeHost(context);
  const roots = host.getWorkspaceRoots();
  const service = new SkillBaseService({
    ...(roots[0] !== undefined ? { cwd: roots[0] } : {}),
    deleteEntry: (targetPath, info) => host.trashEntry(targetPath, info),
  });
  activeHandle = activateSkillBaseExtension(host, service);
  context?.subscriptions.push(activeHandle);
}

export function deactivate(): void {
  activeHandle?.dispose();
  activeHandle = null;
}
