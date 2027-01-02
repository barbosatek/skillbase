import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  INVOCATION_FILTERS,
  matchesInvocationFilter,
  UNASSIGNED_NAMESPACE,
  type BatchToggleOptions,
  type ConflictResolution,
  type InvocationFilter,
  type NamespaceGuide,
  type Skill,
  type SkillBaseService,
  type SkillSetSummary,
} from '@skillbase/core';
import {
  buildTuiRows,
  formatInvocationFilterLabel,
  type TuiGroupMode,
  type TuiRow,
} from './tuiModel.js';

export type PendingDelete =
  | {
      readonly kind: 'confirm-skill';
      readonly skill: Skill;
    }
  | {
      readonly kind: 'confirm-group';
      readonly groupType: 'namespace' | 'scope';
      readonly groupKey: string;
      readonly label: string;
      readonly filteredCount: number;
      readonly totalCount: number;
      readonly isFilteredSubset: boolean;
    }
  | {
      readonly kind: 'choose-set-delete';
      readonly setName: string;
      readonly filteredCount: number;
      readonly totalCount: number;
      readonly isFilteredSubset: boolean;
    }
  | {
      readonly kind: 'confirm-set-skills';
      readonly setName: string;
      readonly filteredCount: number;
      readonly totalCount: number;
      readonly isFilteredSubset: boolean;
    };

export type PendingResolve =
  | {
      readonly kind: 'namespace';
      readonly namespace: string;
      readonly label: string;
    }
  | {
      readonly kind: 'skill';
      readonly skill: Skill;
      readonly candidates: readonly string[];
    };

export interface BatchConflictPromptItem {
  readonly scopeId: string;
  readonly skillName: string;
  readonly candidates: readonly string[];
}

export interface PendingBatchConflicts {
  readonly groupType: 'namespace' | 'set';
  readonly groupKey: string;
  readonly label: string;
  readonly items: readonly BatchConflictPromptItem[];
  readonly currentIndex: number;
  readonly decisions: Readonly<Record<string, string | 'skip'>>;
}

export interface PendingMove {
  readonly kind: 'skill' | 'namespace' | 'set';
  readonly label: string;
  readonly targetId: string;
  readonly sourceScopeId?: string;
  readonly targetScopes: readonly { readonly id: string; readonly label: string }[];
}

export interface TuiState {
  readonly loading: boolean;
  readonly skills: readonly Skill[];
  readonly sets: readonly SkillSetSummary[];
  readonly namespaceGuides: Readonly<Record<string, NamespaceGuide>>;
  readonly rows: readonly TuiRow[];
  readonly groupMode: TuiGroupMode;
  readonly invocationFilter: InvocationFilter;
  readonly selectedIndex: number;
  readonly searchQuery: string;
  readonly isSearching: boolean;
  readonly showDetails: boolean;
  readonly pendingDelete: PendingDelete | null;
  readonly pendingMove: PendingMove | null;
  readonly pendingResolve: PendingResolve | null;
  readonly pendingBatchConflicts: PendingBatchConflicts | null;
  readonly statusMessage: string | null;
  readonly isError: boolean;
  readonly moveSelection: (delta: number) => void;
  readonly setGroupMode: (mode: TuiGroupMode) => void;
  readonly cycleGroupMode: () => void;
  readonly cycleInvocationFilter: () => void;
  readonly enterSearch: () => void;
  readonly exitSearch: () => void;
  readonly updateSearchQuery: (updater: (prev: string) => string) => void;
  readonly toggleDetails: () => void;
  readonly toggleSelected: () => Promise<void>;
  readonly requestDeleteSelected: () => void;
  readonly cancelDelete: () => void;
  readonly requestMoveSelected: () => Promise<void>;
  readonly cancelMove: () => void;
  readonly confirmMoveTarget: (targetScopeLabel: string) => Promise<void>;
  readonly confirmDeleteAction: (
    choice: 'confirm' | 'filtered' | 'all' | 'set-only' | 'set-skills',
  ) => Promise<void>;
  readonly requestResolveSelected: () => void;
  readonly cancelResolve: () => void;
  readonly confirmResolveAction: (keep: ConflictResolution) => Promise<void>;
  readonly chooseBatchConflictOption: (choice: string | 'skip') => Promise<void>;
  readonly cancelBatchConflicts: () => void;
  readonly refresh: () => Promise<void>;
}

const GROUP_ORDER: readonly TuiGroupMode[] = ['namespace', 'set', 'scope'];

export function useSkillBaseTui(service: SkillBaseService): TuiState {
  const [loading, setLoading] = useState(true);
  const [skills, setSkills] = useState<readonly Skill[]>([]);
  const [sets, setSets] = useState<readonly SkillSetSummary[]>([]);
  const [namespaceGuides, setNamespaceGuides] = useState<Readonly<Record<string, NamespaceGuide>>>(
    {},
  );
  const [groupMode, setGroupModeState] = useState<TuiGroupMode>('namespace');
  const [invocationFilter, setInvocationFilter] = useState<InvocationFilter>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [pendingResolve, setPendingResolve] = useState<PendingResolve | null>(null);
  const [pendingBatchConflicts, setPendingBatchConflicts] = useState<PendingBatchConflicts | null>(
    null,
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const mountedRef = useRef(true);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      const [skillsResult, setsResult, guidesResult] = await Promise.all([
        service.discoverSkills({ signal }),
        service.listSets(),
        service.getNamespaceGuides(),
      ]);

      if (!mountedRef.current || signal?.aborted) {
        return;
      }

      if (!skillsResult.ok) {
        setStatusMessage(`Error [${skillsResult.error.code}]: ${skillsResult.error.message}`);
        setIsError(true);
        setLoading(false);
        return;
      }

      setSkills(skillsResult.value);
      if (setsResult.ok) {
        setSets(setsResult.value);
      }
      if (guidesResult.ok) {
        setNamespaceGuides(guidesResult.value);
      }
      setLoading(false);
    },
    [service],
  );

  useEffect(() => {
    mountedRef.current = true;
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => {
      mountedRef.current = false;
      controller.abort();
    };
  }, [loadData]);

  const rows = useMemo(
    () => buildTuiRows(skills, sets, groupMode, searchQuery, invocationFilter),
    [skills, sets, groupMode, searchQuery, invocationFilter],
  );

  const clampedIndex =
    rows.length === 0 ? 0 : Math.min(Math.max(selectedIndex, 0), rows.length - 1);

  const moveSelection = useCallback(
    (delta: number) => {
      if (rows.length === 0) {
        return;
      }
      setSelectedIndex((prev) => {
        const next = prev + delta;
        if (next < 0) {
          return rows.length - 1;
        }
        if (next >= rows.length) {
          return 0;
        }
        return next;
      });
    },
    [rows.length],
  );

  const setGroupMode = useCallback((mode: TuiGroupMode) => {
    setGroupModeState(mode);
    setSelectedIndex(0);
    setStatusMessage(`Grouped by ${mode}.`);
    setIsError(false);
  }, []);

  const cycleGroupMode = useCallback(() => {
    const idx = GROUP_ORDER.indexOf(groupMode);
    const next = GROUP_ORDER[(idx + 1) % GROUP_ORDER.length]!;
    setGroupModeState(next);
    setStatusMessage(`Grouped by ${next}.`);
    setIsError(false);
    setSelectedIndex(0);
  }, [groupMode]);

  const cycleInvocationFilter = useCallback(() => {
    const idx = INVOCATION_FILTERS.indexOf(invocationFilter);
    const next = INVOCATION_FILTERS[(idx + 1) % INVOCATION_FILTERS.length]!;
    setInvocationFilter(next);
    setStatusMessage(`Filter: ${formatInvocationFilterLabel(next)}.`);
    setIsError(false);
    setSelectedIndex(0);
  }, [invocationFilter]);

  const enterSearch = useCallback(() => {
    setIsSearching(true);
  }, []);

  const exitSearch = useCallback(() => {
    setIsSearching(false);
  }, []);

  const updateSearchQuery = useCallback((updater: (prev: string) => string) => {
    setSearchQuery((prev) => updater(prev));
    setSelectedIndex(0);
  }, []);

  const toggleDetails = useCallback(() => {
    setShowDetails((prev) => !prev);
  }, []);

  const toggleSelected = useCallback(async () => {
    const row = rows[clampedIndex];
    if (row === undefined) {
      return;
    }

    if (row.kind === 'skill') {
      const { skill } = row;
      if (skill.conflictKind === 'same-namespace') {
        setStatusMessage(
          `Same-namespace duplicate on "${skill.qualifiedId}". Run: skillbase resolve ${skill.name} --keep newer|older|active|disabled`,
        );
        setIsError(true);
        return;
      }

      const result =
        skill.physicalState === 'active'
          ? await service.disableSkill(skill.qualifiedId, {
              scopeFilter: skill.scopeId,
              physicalState: 'active',
            })
          : await service.enableSkill(skill.qualifiedId, {
              scopeFilter: skill.scopeId,
              physicalState: 'disabled',
            });

      if (!mountedRef.current) {
        return;
      }

      if (!result.ok) {
        setStatusMessage(result.error.message);
        setIsError(true);
      } else if (result.value.swappedFrom !== undefined) {
        setStatusMessage(`Enabled ${skill.qualifiedId} (disabled ${result.value.swappedFrom}).`);
        setIsError(false);
      } else {
        setStatusMessage(
          `${result.value.action === 'enabled' ? 'Enabled' : 'Disabled'} ${skill.name}.`,
        );
        setIsError(false);
      }
      await loadData();
      return;
    }

    // Group row toggle
    const filterOpts: BatchToggleOptions = invocationFilter !== 'all' ? { invocationFilter } : {};
    if (row.groupType === 'namespace' || (row.groupType === 'set' && row.groupKey !== '(no set)')) {
      const shouldDisable = row.enabledCount > 0;
      if (!shouldDisable) {
        const targeted = skills.filter((s) => {
          if (invocationFilter !== 'all' && !matchesInvocationFilter(s, invocationFilter)) {
            return false;
          }
          return row.groupType === 'namespace'
            ? (s.namespace ?? UNASSIGNED_NAMESPACE) === row.groupKey
            : s.sets.includes(row.groupKey);
        });
        const conflictItems: BatchConflictPromptItem[] = [];
        const seen = new Set<string>();
        for (const target of targeted) {
          const groupKey = `${target.scopeId}\0${target.name}`;
          if (seen.has(groupKey)) {
            continue;
          }
          const peers = skills.filter(
            (s) => s.scopeId === target.scopeId && s.name === target.name,
          );
          const uniqueIds = [...new Set(peers.map((p) => p.qualifiedId))].sort((a, b) =>
            a.localeCompare(b),
          );
          if (uniqueIds.length > 1) {
            seen.add(groupKey);
            conflictItems.push({
              scopeId: target.scopeId,
              skillName: target.name,
              candidates: uniqueIds,
            });
          }
        }
        if (conflictItems.length > 0) {
          setPendingBatchConflicts({
            groupType: row.groupType,
            groupKey: row.groupKey,
            label: row.label,
            items: conflictItems,
            currentIndex: 0,
            decisions: {},
          });
          return;
        }
      }

      const result =
        row.groupType === 'namespace'
          ? shouldDisable
            ? await service.disableNamespace(row.groupKey, filterOpts)
            : await service.enableNamespace(row.groupKey, filterOpts)
          : shouldDisable
            ? await service.disableSet(row.groupKey, filterOpts)
            : await service.enableSet(row.groupKey, filterOpts);
      if (!mountedRef.current) {
        return;
      }
      if (!result.ok) {
        setStatusMessage(result.error.message);
        setIsError(true);
      } else {
        const swappedNote =
          result.value.warnings.length > 0 ? ` (${result.value.warnings[0]})` : '';
        setStatusMessage(
          `${shouldDisable ? 'Disabled' : 'Enabled'} ${row.groupType} "${row.label}": ${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts.${swappedNote}`,
        );
        setIsError(result.value.conflicts.length > 0);
      }
      await loadData();
      return;
    }

    setStatusMessage('Select an individual skill to toggle within a scope.');
    setIsError(false);
  }, [clampedIndex, invocationFilter, loadData, rows, service, skills]);

  const cancelBatchConflicts = useCallback(() => {
    setPendingBatchConflicts(null);
    setStatusMessage('Batch enable cancelled.');
    setIsError(false);
  }, []);

  const chooseBatchConflictOption = useCallback(
    async (choice: string | 'skip') => {
      if (pendingBatchConflicts === null) {
        return;
      }
      const currentItem = pendingBatchConflicts.items[pendingBatchConflicts.currentIndex];
      if (currentItem === undefined) {
        return;
      }
      const decisionKey = `${currentItem.scopeId}\0${currentItem.skillName}`;
      const nextDecisions = {
        ...pendingBatchConflicts.decisions,
        [decisionKey]: choice,
      };
      const nextIndex = pendingBatchConflicts.currentIndex + 1;
      if (nextIndex < pendingBatchConflicts.items.length) {
        setPendingBatchConflicts({
          ...pendingBatchConflicts,
          currentIndex: nextIndex,
          decisions: nextDecisions,
        });
        return;
      }

      const completed = pendingBatchConflicts;
      setPendingBatchConflicts(null);
      const batchOpts: BatchToggleOptions = {
        ...(invocationFilter !== 'all' ? { invocationFilter } : {}),
        conflictStrategy: 'per-skill-decisions',
        conflictDecisions: nextDecisions,
      };
      const result =
        completed.groupType === 'namespace'
          ? await service.enableNamespace(completed.groupKey, batchOpts)
          : await service.enableSet(completed.groupKey, batchOpts);
      if (!mountedRef.current) {
        return;
      }
      if (!result.ok) {
        setStatusMessage(result.error.message);
        setIsError(true);
      } else {
        const swappedNote =
          result.value.warnings.length > 0 ? ` (${result.value.warnings[0]})` : '';
        setStatusMessage(
          `Enabled ${completed.groupType} "${completed.label}": ${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts.${swappedNote}`,
        );
        setIsError(result.value.conflicts.length > 0);
      }
      await loadData();
    },
    [invocationFilter, loadData, pendingBatchConflicts, service],
  );

  const requestDeleteSelected = useCallback(() => {
    const row = rows[clampedIndex];
    if (row === undefined) {
      return;
    }

    if (row.kind === 'skill') {
      setPendingDelete({ kind: 'confirm-skill', skill: row.skill });
      return;
    }

    if (row.groupType === 'set') {
      if (row.groupKey === '(no set)') {
        setStatusMessage('Select an individual skill to delete.');
        setIsError(false);
        return;
      }
      const totalCount = skills.filter((s) => s.sets.includes(row.groupKey)).length;
      const filteredCount = row.totalCount;
      setPendingDelete({
        kind: 'choose-set-delete',
        setName: row.groupKey,
        filteredCount,
        totalCount,
        isFilteredSubset: invocationFilter !== 'all' && filteredCount < totalCount,
      });
      return;
    }

    const totalCount =
      row.groupType === 'namespace'
        ? skills.filter((s) => (s.namespace ?? 'unassigned') === row.groupKey).length
        : skills.filter((s) => s.scopeLabel === row.groupKey).length;
    const filteredCount = row.totalCount;
    setPendingDelete({
      kind: 'confirm-group',
      groupType: row.groupType,
      groupKey: row.groupKey,
      label: row.label,
      filteredCount,
      totalCount,
      isFilteredSubset: invocationFilter !== 'all' && filteredCount < totalCount,
    });
  }, [clampedIndex, invocationFilter, rows, skills]);

  const cancelDelete = useCallback(() => {
    setPendingDelete(null);
    setStatusMessage('Delete cancelled.');
    setIsError(false);
  }, []);

  const confirmDeleteAction = useCallback(
    async (choice: 'confirm' | 'filtered' | 'all' | 'set-only' | 'set-skills') => {
      if (pendingDelete === null) {
        return;
      }

      if (pendingDelete.kind === 'choose-set-delete') {
        if (choice === 'set-only') {
          setPendingDelete(null);
          const result = await service.deleteSet(pendingDelete.setName);
          if (!mountedRef.current) return;
          if (!result.ok) {
            setStatusMessage(result.error.message);
            setIsError(true);
          } else {
            setStatusMessage(`Deleted skill set "${pendingDelete.setName}" (files kept).`);
            setIsError(false);
          }
          await loadData();
          return;
        }
        if (choice === 'set-skills') {
          setPendingDelete({
            kind: 'confirm-set-skills',
            setName: pendingDelete.setName,
            filteredCount: pendingDelete.filteredCount,
            totalCount: pendingDelete.totalCount,
            isFilteredSubset: pendingDelete.isFilteredSubset,
          });
          return;
        }
        return;
      }

      const current = pendingDelete;
      setPendingDelete(null);

      if (current.kind === 'confirm-skill') {
        const result = await service.deleteSkill(current.skill.qualifiedId, {
          scopeFilter: current.skill.scopeId,
          physicalState: current.skill.physicalState,
        });
        if (!mountedRef.current) return;
        if (!result.ok) {
          setStatusMessage(result.error.message);
          setIsError(true);
        } else {
          setStatusMessage(`Deleted ${current.skill.name}.`);
          setIsError(false);
        }
        await loadData();
        return;
      }

      const useFilter = choice === 'filtered' ? { invocationFilter } : {};

      if (current.kind === 'confirm-set-skills') {
        const result = await service.deleteSetSkills(current.setName, useFilter);
        if (!mountedRef.current) return;
        if (!result.ok) {
          setStatusMessage(result.error.message);
          setIsError(true);
        } else {
          setStatusMessage(
            `Deleted ${result.value.deleted.length} skill(s) in set "${current.setName}".`,
          );
          setIsError(false);
        }
        await loadData();
        return;
      }

      const result =
        current.groupType === 'namespace'
          ? await service.deleteNamespace(current.groupKey, useFilter)
          : await service.deleteScopeSkills(current.groupKey, useFilter);
      if (!mountedRef.current) return;
      if (!result.ok) {
        setStatusMessage(result.error.message);
        setIsError(true);
      } else {
        setStatusMessage(`Deleted ${result.value.deleted.length} skill(s) in "${current.label}".`);
        setIsError(false);
      }
      await loadData();
    },
    [invocationFilter, loadData, pendingDelete, service],
  );

  const requestResolveSelected = useCallback(() => {
    const row = rows[clampedIndex];
    if (row === undefined) {
      return;
    }
    if (row.kind === 'group' && row.groupType === 'namespace') {
      const hasSameNsDuplicates = skills.some(
        (s) =>
          (s.namespace ?? UNASSIGNED_NAMESPACE) === row.groupKey &&
          s.conflictKind === 'same-namespace',
      );
      if (!hasSameNsDuplicates) {
        setStatusMessage(`No same-namespace duplicate conflicts in "${row.label}".`);
        setIsError(false);
        return;
      }
      setPendingResolve({ kind: 'namespace', namespace: row.groupKey, label: row.label });
      return;
    }
    if (row.kind === 'skill' && row.skill.isConflicted) {
      const candidates =
        row.skill.conflictKind === 'cross-namespace'
          ? [
              ...new Set(
                skills
                  .filter((s) => s.scopeId === row.skill.scopeId && s.name === row.skill.name)
                  .map((s) => s.qualifiedId),
              ),
            ].sort((a, b) => a.localeCompare(b))
          : [];
      setPendingResolve({ kind: 'skill', skill: row.skill, candidates });
      return;
    }
    setStatusMessage('Select a conflicted skill or namespace with duplicate conflicts to resolve.');
    setIsError(false);
  }, [clampedIndex, rows, skills]);

  const cancelResolve = useCallback(() => {
    setPendingResolve(null);
    setStatusMessage('Resolve cancelled.');
    setIsError(false);
  }, []);

  const confirmResolveAction = useCallback(
    async (keep: ConflictResolution) => {
      if (pendingResolve === null) {
        return;
      }
      const current = pendingResolve;
      setPendingResolve(null);

      if (current.kind === 'namespace') {
        const nsKeep = keep === 'older' ? 'older' : 'newer';
        const result = await service.resolveNamespaceConflicts(current.namespace, nsKeep);
        if (!mountedRef.current) return;
        if (!result.ok) {
          setStatusMessage(result.error.message);
          setIsError(true);
        } else {
          setStatusMessage(
            `Resolved ${result.value.resolved.length} conflict(s) in "${current.label}" (kept ${nsKeep}).`,
          );
          setIsError(false);
        }
        await loadData();
        return;
      }

      const result = await service.resolveConflict(current.skill.name, keep, {
        scopeFilter: current.skill.scopeId,
      });
      if (!mountedRef.current) return;
      if (!result.ok) {
        setStatusMessage(result.error.message);
        setIsError(true);
      } else {
        setStatusMessage(
          `Resolved "${current.skill.name}" (kept ${result.value.keptQualifiedId}).`,
        );
        setIsError(false);
      }
      await loadData();
    },
    [loadData, pendingResolve, service],
  );

  const refresh = useCallback(async () => {
    setStatusMessage('Refreshed skills.');
    setIsError(false);
    await loadData();
  }, [loadData]);

  const requestMoveSelected = useCallback(async () => {
    const row = rows[clampedIndex];
    if (row === undefined) {
      return;
    }
    const scopesRes = await service.listScopes();
    if (!scopesRes.ok) {
      setStatusMessage(scopesRes.error.message);
      setIsError(true);
      return;
    }
    const allScopes = scopesRes.value.map((s) => ({ id: s.id, label: s.label }));
    if (row.kind === 'skill') {
      if (row.skill.isConflicted) {
        setStatusMessage(`Resolve conflict on "${row.skill.name}" before moving.`);
        setIsError(true);
        return;
      }
      const targets = allScopes.filter((s) => s.id !== row.skill.scopeId);
      if (targets.length === 0) {
        setStatusMessage('No other target scope available.');
        setIsError(true);
        return;
      }
      setPendingMove({
        kind: 'skill',
        label: row.skill.name,
        targetId: row.skill.qualifiedId,
        sourceScopeId: row.skill.scopeId,
        targetScopes: targets,
      });
      return;
    }
    if (row.groupType === 'namespace' && row.groupKey !== UNASSIGNED_NAMESPACE) {
      setPendingMove({
        kind: 'namespace',
        label: row.label,
        targetId: row.groupKey,
        targetScopes: allScopes,
      });
      return;
    }
    if (row.groupType === 'set' && row.groupKey !== '(no set)') {
      setPendingMove({
        kind: 'set',
        label: row.label,
        targetId: row.groupKey,
        targetScopes: allScopes,
      });
      return;
    }
    setStatusMessage('Select a skill, namespace, or skill set to move.');
    setIsError(true);
  }, [clampedIndex, rows, service]);

  const cancelMove = useCallback(() => {
    setPendingMove(null);
    setStatusMessage('Move cancelled.');
    setIsError(false);
  }, []);

  const confirmMoveTarget = useCallback(
    async (targetScopeLabel: string) => {
      if (pendingMove === null) {
        return;
      }
      const current = pendingMove;
      setPendingMove(null);
      const opts = {
        fromScope: current.sourceScopeId,
        toScope: targetScopeLabel,
        invocationFilter: invocationFilter === 'all' ? undefined : invocationFilter,
      };
      const result =
        current.kind === 'skill'
          ? await service.moveSkill(current.targetId, opts)
          : current.kind === 'namespace'
            ? await service.moveNamespace(current.targetId, opts)
            : await service.moveSet(current.targetId, opts);
      if (!result.ok) {
        setStatusMessage(result.error.message);
        setIsError(true);
      } else {
        const { moved, blocked, warnings } = result.value;
        const warnSuffix = warnings.length > 0 ? ` (${warnings[0]})` : '';
        setStatusMessage(
          `Moved ${moved.length} skill(s) to ${targetScopeLabel}${blocked.length > 0 ? `, ${blocked.length} blocked` : ''}.${warnSuffix}`,
        );
        setIsError(blocked.length > 0);
      }
      await loadData();
    },
    [invocationFilter, loadData, pendingMove, service],
  );

  return {
    loading,
    skills,
    sets,
    namespaceGuides,
    rows,
    groupMode,
    invocationFilter,
    selectedIndex: clampedIndex,
    searchQuery,
    isSearching,
    showDetails,
    pendingDelete,
    pendingMove,
    pendingResolve,
    pendingBatchConflicts,
    statusMessage,
    isError,
    moveSelection,
    setGroupMode,
    cycleGroupMode,
    cycleInvocationFilter,
    enterSearch,
    exitSearch,
    updateSearchQuery,
    toggleDetails,
    toggleSelected,
    requestDeleteSelected,
    cancelDelete,
    requestMoveSelected,
    cancelMove,
    confirmMoveTarget,
    confirmDeleteAction,
    requestResolveSelected,
    cancelResolve,
    confirmResolveAction,
    chooseBatchConflictOption,
    cancelBatchConflicts,
    refresh,
  };
}
