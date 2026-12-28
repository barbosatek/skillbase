import {
  isInvocationFilter,
  type ConflictResolution,
  type InvocationFilter,
  type Skill,
  type SkillBaseService,
} from '@skillbase/core';
import {
  SkillTreeDataProvider,
  type GroupTreeNode,
  type SkillBaseTreeNode,
  type SkillTreeNode,
} from './SkillTreeDataProvider.js';
import { StatusBarController } from './StatusBarController.js';
import type { Disposable, VsCodeHost } from './vscodeApi.js';
import { WorkspaceWatcher } from './WorkspaceWatcher.js';

export interface SkillBaseExtensionHandle extends Disposable {
  readonly treeProvider: SkillTreeDataProvider;
  readonly statusBar: StatusBarController;
  readonly refresh: () => Promise<void>;
}

export interface ActivateExtensionOptions {
  readonly debounceMs?: number;
}

const INVOCATION_FILTER_STATE_KEY = 'skillbase.invocationFilter';

const INVOCATION_PICK_LABELS: Readonly<Record<string, InvocationFilter>> = {
  'All skills': 'all',
  'User-only (manual slash commands)': 'user-only',
  'User-invocable (exclude model-only)': 'user-invocable',
  'Model-invocable (auto-triggered)': 'model-invocable',
};

function formatViewFilterDescription(filter: InvocationFilter): string | undefined {
  switch (filter) {
    case 'all':
      return undefined;
    case 'user-only':
      return 'Filter: User-only';
    case 'user-invocable':
      return 'Filter: User-invocable';
    case 'model-invocable':
      return 'Filter: Model-invocable';
  }
}

function isSkillNode(arg: unknown): arg is SkillTreeNode {
  return typeof arg === 'object' && arg !== null && (arg as { kind?: unknown }).kind === 'skill';
}

function isGroupNode(arg: unknown): arg is GroupTreeNode {
  return typeof arg === 'object' && arg !== null && (arg as { kind?: unknown }).kind === 'group';
}

export function activateSkillBaseExtension(
  host: VsCodeHost,
  service: SkillBaseService,
  options: ActivateExtensionOptions = {},
): SkillBaseExtensionHandle {
  const disposables: Disposable[] = [];
  const getRoots = () => host.getWorkspaceRoots();

  const savedFilterRaw = host.getWorkspaceState<string>(INVOCATION_FILTER_STATE_KEY);
  const initialFilter: InvocationFilter =
    savedFilterRaw !== undefined && isInvocationFilter(savedFilterRaw) ? savedFilterRaw : 'all';

  const treeProvider = new SkillTreeDataProvider(service, getRoots, initialFilter);
  const statusBar = new StatusBarController(host.createStatusBarItem('skillbase.refresh'));

  const refresh = async (): Promise<void> => {
    const snapshot = await treeProvider.refresh();
    statusBar.update(snapshot.skills);
    if (snapshot.errorMessage !== undefined) {
      host.showErrorMessage(`SkillBase: ${snapshot.errorMessage}`);
    }
  };

  const resolveSkillFromArgOrPick = async (
    arg: unknown,
    filter?: (skill: Skill) => boolean,
  ): Promise<Skill | undefined> => {
    if (isSkillNode(arg)) {
      return arg.skill;
    }
    const candidates = treeProvider
      .getSnapshot()
      .skills.filter((s) => (filter !== undefined ? filter(s) : true));
    if (candidates.length === 0) {
      host.showInformationMessage('SkillBase: No matching skills found.');
      return undefined;
    }
    const labelMap = new Map(
      candidates.map((s) => [`${s.namespace ?? 'unassigned'}/${s.name} (${s.scopeLabel})`, s]),
    );
    const chosen = await host.showQuickPick([...labelMap.keys()], {
      placeHolder: 'Select a skill',
    });
    return chosen !== undefined ? labelMap.get(chosen) : undefined;
  };

  const treeView = host.registerTreeDataProvider<SkillBaseTreeNode>(
    'skillbase.skillsView',
    treeProvider,
  );
  treeView.setDescription(formatViewFilterDescription(initialFilter));
  disposables.push(treeView, statusBar);

  disposables.push(
    host.registerCommand('skillbase.refresh', async () => {
      await refresh();
    }),

    host.registerCommand('skillbase.filterInvocation', async () => {
      const choice = await host.showQuickPick(Object.keys(INVOCATION_PICK_LABELS), {
        placeHolder: 'Filter skills by invocation mode',
      });
      if (choice === undefined) {
        return;
      }
      const nextFilter = INVOCATION_PICK_LABELS[choice];
      if (nextFilter === undefined) {
        return;
      }
      treeProvider.setInvocationFilter(nextFilter);
      treeView.setDescription(formatViewFilterDescription(nextFilter));
      await host.updateWorkspaceState(INVOCATION_FILTER_STATE_KEY, nextFilter);
    }),

    host.registerCommand('skillbase.groupByNamespace', () => {
      treeProvider.setGroupMode('namespace');
    }),

    host.registerCommand('skillbase.groupBySet', () => {
      treeProvider.setGroupMode('set');
    }),

    host.registerCommand('skillbase.groupByScope', () => {
      treeProvider.setGroupMode('scope');
    }),

    host.registerCommand('skillbase.openSkillFile', async (arg: unknown) => {
      const filePath = typeof arg === 'string' ? arg : isSkillNode(arg) ? arg.skill.skillFilePath : undefined;
      if (filePath !== undefined) {
        await host.openMarkdownPreview(filePath);
      }
    }),

    host.registerCommand('skillbase.toggleSkill', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill === undefined) {
        return;
      }
      if (skill.status === 'conflict') {
        host.showWarningMessage(
          `SkillBase: "${skill.name}" has a conflict. Use "Resolve Skill Conflict" to choose active or disabled.`,
        );
        return;
      }

      const workspaceRoots = getRoots();
      const targetOpts = {
        scopeFilter: skill.scopeId,
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
      };
      const result =
        skill.status === 'enabled'
          ? await service.disableSkill(skill.name, targetOpts)
          : await service.enableSkill(skill.name, targetOpts);

      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(
          `SkillBase: ${result.value.action === 'enabled' ? 'Enabled' : 'Disabled'} ${skill.name}.`,
        );
      }
      await refresh();
    }),

    host.registerCommand('skillbase.enableGroup', async (arg: unknown) => {
      if (!isGroupNode(arg)) {
        return;
      }
      const workspaceRoots = getRoots();
      const invocationFilter = treeProvider.getInvocationFilter();
      const targetOpts = {
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
        ...(invocationFilter !== 'all' ? { invocationFilter } : {}),
      };
      const result =
        arg.groupType === 'namespace'
          ? await service.enableNamespace(arg.groupKey, targetOpts)
          : arg.groupType === 'set'
            ? await service.enableSet(arg.groupKey, targetOpts)
            : null;
      if (result === null) {
        return;
      }
      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(
          `SkillBase: Enabled "${arg.label}" (${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts).`,
        );
      }
      await refresh();
    }),

    host.registerCommand('skillbase.disableGroup', async (arg: unknown) => {
      if (!isGroupNode(arg)) {
        return;
      }
      const workspaceRoots = getRoots();
      const invocationFilter = treeProvider.getInvocationFilter();
      const targetOpts = {
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
        ...(invocationFilter !== 'all' ? { invocationFilter } : {}),
      };
      const result =
        arg.groupType === 'namespace'
          ? await service.disableNamespace(arg.groupKey, targetOpts)
          : arg.groupType === 'set'
            ? await service.disableSet(arg.groupKey, targetOpts)
            : null;
      if (result === null) {
        return;
      }
      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(
          `SkillBase: Disabled "${arg.label}" (${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts).`,
        );
      }
      await refresh();
    }),

    host.registerCommand('skillbase.assignNamespace', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill === undefined) {
        return;
      }
      const input = await host.showInputBox({
        prompt: `Assign namespace for "${skill.name}" (leave blank to clear override)`,
        value: skill.namespace ?? '',
        placeHolder: 'e.g. mattpocock or poteto',
      });
      if (input === undefined) {
        return;
      }

      const workspaceRoots = getRoots();
      const targetOpts = {
        scopeFilter: skill.scopeId,
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
      };
      const result =
        input.trim().length === 0
          ? await service.clearNamespace(skill.name, targetOpts)
          : await service.setNamespace(skill.name, input, targetOpts);

      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(
          `SkillBase: Namespace for "${skill.name}" is now ${result.value.namespace ?? 'unassigned'}.`,
        );
      }
      await refresh();
    }),

    host.registerCommand('skillbase.manageSets', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill === undefined) {
        return;
      }
      const action = await host.showQuickPick(['Add to set', 'Remove from set'], {
        placeHolder: `Manage skill sets for "${skill.name}"`,
      });
      if (action === undefined) {
        return;
      }

      const setName = await host.showInputBox({
        prompt: `Enter skill set name (${action})`,
        placeHolder: 'e.g. frontend, writing, work',
      });
      if (setName === undefined || setName.trim().length === 0) {
        return;
      }

      const workspaceRoots = getRoots();
      const targetOpts = {
        scopeFilter: skill.scopeId,
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
      };

      if (action === 'Add to set') {
        await service.createSet(setName, targetOpts);
        const result = await service.addToSet(setName, [skill.name], targetOpts);
        if (!result.ok) {
          host.showErrorMessage(`SkillBase: ${result.error.message}`);
        } else {
          host.showInformationMessage(`SkillBase: Added "${skill.name}" to set "${setName}".`);
        }
      } else {
        const result = await service.removeFromSet(setName, [skill.name], targetOpts);
        if (!result.ok) {
          host.showErrorMessage(`SkillBase: ${result.error.message}`);
        } else {
          host.showInformationMessage(`SkillBase: Removed "${skill.name}" from set "${setName}".`);
        }
      }
      await refresh();
    }),

    host.registerCommand('skillbase.resolveConflict', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg, (s) => s.status === 'conflict');
      if (skill === undefined) {
        return;
      }
      const choice = await host.showQuickPick(['active', 'disabled'], {
        placeHolder: `Conflict on "${skill.name}" — which copy should be kept?`,
      });
      if (choice !== 'active' && choice !== 'disabled') {
        return;
      }
      const keep: ConflictResolution = choice;
      const workspaceRoots = getRoots();
      const result = await service.resolveConflict(skill.name, keep, {
        scopeFilter: skill.scopeId,
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
      });
      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(
          `SkillBase: Resolved conflict for "${skill.name}" (kept ${keep}).`,
        );
      }
      await refresh();
    }),
  );

  const watcher = new WorkspaceWatcher(host, refresh, {
    debounceMs: options.debounceMs,
  });
  disposables.push(watcher);

  void refresh();

  return {
    treeProvider,
    statusBar,
    refresh,
    dispose: () => {
      while (disposables.length > 0) {
        const item = disposables.pop()!;
        item.dispose();
      }
    },
  };
}
