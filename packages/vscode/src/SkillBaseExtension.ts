import {
  formatInvocationFilterLabel,
  formatNamespaceGuideMarkdown,
  formatSkillExplanationMarkdown,
  INVOCATION_FILTERS,
  isInvocationFilter,
  type BatchDeleteOptions,
  type BatchToggleOptions,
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
const COMPANION_PROMPT_DISMISSED_KEY = 'skillbase.companionPromptDismissedVersion';

const INVOCATION_PICK_BY_FILTER: Readonly<Record<InvocationFilter, string>> = {
  all: 'All skills',
  'user-only': 'User-only (manual slash commands)',
  'user-invocable': 'User-invocable (exclude model-only)',
  'model-invocable': 'Model-invocable (auto-triggered)',
};

const INVOCATION_FILTER_BY_PICK: Readonly<Record<string, InvocationFilter>> = Object.fromEntries(
  INVOCATION_FILTERS.map((filter) => [INVOCATION_PICK_BY_FILTER[filter], filter]),
);

function formatViewFilterDescription(filter: InvocationFilter): string | undefined {
  return filter === 'all' ? undefined : `Filter: ${formatInvocationFilterLabel(filter)}`;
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
  let isDisposed = false;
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

  const handleGroupToggle = async (mode: 'enable' | 'disable', arg: unknown): Promise<void> => {
    if (!isGroupNode(arg)) {
      return;
    }
    const workspaceRoots = getRoots();
    const invocationFilter = treeProvider.getInvocationFilter();
    const targetOpts: BatchToggleOptions = {
      ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
      ...(invocationFilter !== 'all' ? { invocationFilter } : {}),
    };
    const result =
      arg.groupType === 'namespace'
        ? mode === 'enable'
          ? await service.enableNamespace(arg.groupKey, targetOpts)
          : await service.disableNamespace(arg.groupKey, targetOpts)
        : arg.groupType === 'set'
          ? mode === 'enable'
            ? await service.enableSet(arg.groupKey, targetOpts)
            : await service.disableSet(arg.groupKey, targetOpts)
          : null;
    if (result === null) {
      return;
    }
    if (!result.ok) {
      host.showErrorMessage(`SkillBase: ${result.error.message}`);
    } else {
      const verb = mode === 'enable' ? 'Enabled' : 'Disabled';
      host.showInformationMessage(
        `SkillBase: ${verb} "${arg.label}" (${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts).`,
      );
    }
    await refresh();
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
      const choice = await host.showQuickPick(
        INVOCATION_FILTERS.map((filter) => INVOCATION_PICK_BY_FILTER[filter]),
        {
          placeHolder: 'Filter skills by invocation mode',
        },
      );
      if (choice === undefined) {
        return;
      }
      const nextFilter = INVOCATION_FILTER_BY_PICK[choice];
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
      if (typeof arg === 'string') {
        await host.openMarkdownPreview(arg);
        return;
      }
      if (isSkillNode(arg)) {
        const { skill } = arg;
        if (skill.explanation !== null) {
          await host.openVirtualMarkdownPreview(
            `skill-${skill.scopeId}-${skill.name}`,
            formatSkillExplanationMarkdown(skill),
          );
        } else {
          await host.openMarkdownPreview(skill.skillFilePath);
        }
      }
    }),

    host.registerCommand('skillbase.openRawSkillFile', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill !== undefined) {
        await host.openMarkdownPreview(skill.skillFilePath);
      }
    }),

    host.registerCommand('skillbase.viewNamespaceGuide', async (arg: unknown) => {
      let namespaceKey: string | undefined;
      if (isGroupNode(arg) && arg.groupType === 'namespace') {
        namespaceKey = arg.groupKey;
      } else {
        const namespaces = [
          ...new Set(
            treeProvider
              .getSnapshot()
              .skills.map((s) => s.namespace)
              .filter((ns): ns is string => ns !== null),
          ),
        ].sort((a, b) => a.localeCompare(b));
        if (namespaces.length === 0) {
          host.showInformationMessage('SkillBase: No namespaced skills found.');
          return;
        }
        namespaceKey = await host.showQuickPick(namespaces, {
          placeHolder: 'Select a namespace to view its guide',
        });
      }
      if (namespaceKey === undefined) {
        return;
      }
      const workspaceRoots = getRoots();
      const result = await service.getNamespaceGuide(namespaceKey, {
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
      });
      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
        return;
      }
      await host.openVirtualMarkdownPreview(
        `namespace-${result.value.namespace}`,
        formatNamespaceGuideMarkdown(result.value),
      );
    }),

    host.registerCommand('skillbase.setupCompanionSkill', async () => {
      const result = await service.installCompanionSkill();
      if (result.action === 'installed') {
        host.showInformationMessage(
          `SkillBase: Installed companion skill v${result.status.bundledVersion} to ${result.status.installPath}.`,
        );
      } else if (result.action === 'updated') {
        host.showInformationMessage(
          `SkillBase: Updated companion skill to v${result.status.bundledVersion}.`,
        );
      } else {
        host.showInformationMessage(
          `SkillBase: Companion skill v${result.status.bundledVersion} is already up-to-date.`,
        );
      }
      await refresh();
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
      await handleGroupToggle('enable', arg);
    }),

    host.registerCommand('skillbase.disableGroup', async (arg: unknown) => {
      await handleGroupToggle('disable', arg);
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

    host.registerCommand('skillbase.deleteSkill', async (arg: unknown) => {
      const skill = await resolveSkillFromArgOrPick(arg);
      if (skill === undefined) {
        return;
      }

      const detailLines = [`Scope: ${skill.scopeLabel}`];
      if (skill.status === 'conflict') {
        detailLines.push(
          `Conflict: both copies will be moved to Trash:\n• ${skill.activePath}\n• ${skill.disabledPath}`,
        );
      } else if (skill.isSymlink) {
        detailLines.push('Symlink: only the symlink entry will be removed; target stays intact.');
      }
      detailLines.push('Matching entries in skillbase.json and skills-lock.json will be cleaned.');

      const confirmed = await host.showWarningModal(
        `Move skill "${skill.name}" to Trash?`,
        detailLines.join('\n'),
        ['Move to Trash'],
      );
      if (confirmed !== 'Move to Trash') {
        return;
      }

      const workspaceRoots = getRoots();
      const result = await service.deleteSkill(skill.name, {
        scopeFilter: skill.scopeId,
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
      });
      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(`SkillBase: Moved "${skill.name}" to Trash.`);
      }
      await refresh();
    }),

    host.registerCommand('skillbase.deleteSet', async (arg: unknown) => {
      if (!isGroupNode(arg) || arg.groupType !== 'set' || arg.groupKey === '(no set)') {
        return;
      }
      const confirmed = await host.showWarningModal(
        `Delete skill set "${arg.label}"?`,
        'Removes only the set definition from skillbase.json. Skill files on disk are kept.',
        ['Delete Skill Set'],
      );
      if (confirmed !== 'Delete Skill Set') {
        return;
      }
      const workspaceRoots = getRoots();
      const result = await service.deleteSet(arg.groupKey, {
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
      });
      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(
          `SkillBase: Deleted skill set "${arg.label}" (skill files kept).`,
        );
      }
      await refresh();
    }),

    host.registerCommand('skillbase.deleteGroup', async (arg: unknown) => {
      if (!isGroupNode(arg)) {
        return;
      }
      if (arg.groupType === 'set' && arg.groupKey === '(no set)') {
        return;
      }

      const workspaceRoots = getRoots();
      const allSkills = treeProvider.getSnapshot().skills;
      const invocationFilter = treeProvider.getInvocationFilter();
      const filteredCount = arg.skills.length;
      const totalCount =
        arg.groupType === 'namespace'
          ? allSkills.filter((s) => (s.namespace ?? 'unassigned') === arg.groupKey).length
          : arg.groupType === 'set'
            ? allSkills.filter((s) => s.sets.includes(arg.groupKey)).length
            : allSkills.filter((s) => s.scopeLabel === arg.groupKey).length;

      const isFilteredSubset = invocationFilter !== 'all' && filteredCount < totalCount;
      const scopeWarning =
        arg.groupType === 'scope'
          ? `WARNING: You are deleting skills from the "${arg.label}" scope.`
          : undefined;
      const detailParts = [
        ...(scopeWarning !== undefined ? [scopeWarning] : []),
        'Files will be moved to Trash (symlinks remove only the link) and pruned from skillbase.json and lockfiles.',
      ];

      let applyInvocationFilter = false;
      if (isFilteredSubset) {
        const filteredLabel = `Delete ${filteredCount} filtered`;
        const allLabel = `Delete all ${totalCount}`;
        const choice = await host.showWarningModal(
          `Delete skills in "${arg.label}"?`,
          `Filter "${formatInvocationFilterLabel(invocationFilter)}" is active (${filteredCount} of ${totalCount} skills visible).\n${detailParts.join('\n')}`,
          [filteredLabel, allLabel],
        );
        if (choice !== filteredLabel && choice !== allLabel) {
          return;
        }
        applyInvocationFilter = choice === filteredLabel;
      } else {
        const heading =
          arg.groupType === 'scope'
            ? `Move all ${totalCount} skill(s) in scope "${arg.label}" to Trash?`
            : `Move ${totalCount} skill(s) in "${arg.label}" to Trash?`;
        const choice = await host.showWarningModal(heading, detailParts.join('\n'), [
          'Move to Trash',
        ]);
        if (choice !== 'Move to Trash') {
          return;
        }
      }

      const deleteOpts: BatchDeleteOptions = {
        ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
        ...(applyInvocationFilter ? { invocationFilter } : {}),
      };

      const result =
        arg.groupType === 'namespace'
          ? await service.deleteNamespace(arg.groupKey, deleteOpts)
          : arg.groupType === 'set'
            ? await service.deleteSetSkills(arg.groupKey, deleteOpts)
            : await service.deleteScopeSkills(arg.groupKey, {
                ...(workspaceRoots.length > 0 ? { workspaceRoots } : {}),
                ...(applyInvocationFilter ? { invocationFilter } : {}),
              });

      if (!result.ok) {
        host.showErrorMessage(`SkillBase: ${result.error.message}`);
      } else {
        host.showInformationMessage(
          `SkillBase: Moved ${result.value.deleted.length} skill(s) in "${arg.label}" to Trash.`,
        );
      }
      await refresh();
    }),
  );

  const watcher = new WorkspaceWatcher(host, refresh, {
    debounceMs: options.debounceMs,
  });
  disposables.push(watcher);

  const checkCompanionSkillPrompt = async (): Promise<void> => {
    const status = await service.getCompanionSkillStatus();
    if (isDisposed || (status.installed && status.upToDate)) {
      return;
    }
    const dismissedVersion = host.getWorkspaceState<string>(COMPANION_PROMPT_DISMISSED_KEY);
    if (dismissedVersion === status.bundledVersion) {
      return;
    }
    const message = status.installed
      ? `SkillBase: Companion skill "skillbase-explain" can be updated to v${status.bundledVersion}.`
      : `SkillBase: Install companion skill "skillbase-explain" v${status.bundledVersion} globally to generate structured skill explanations.`;
    const choice = await host.showInformationPrompt(message, ['Install / Update', 'Dismiss']);
    if (isDisposed) {
      return;
    }
    if (choice === 'Install / Update') {
      const installed = await service.installCompanionSkill();
      host.showInformationMessage(
        `SkillBase: Companion skill v${installed.status.bundledVersion} ready at ${installed.status.installPath}.`,
      );
      await refresh();
    } else if (choice === 'Dismiss') {
      await host.updateWorkspaceState(COMPANION_PROMPT_DISMISSED_KEY, status.bundledVersion);
    }
  };

  void refresh();
  void checkCompanionSkillPrompt();

  return {
    treeProvider,
    statusBar,
    refresh,
    dispose: () => {
      isDisposed = true;
      while (disposables.length > 0) {
        const item = disposables.pop()!;
        item.dispose();
      }
    },
  };
}
