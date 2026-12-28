import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Skill, SkillBaseService, SkillSetSummary } from '@skillbase/core';
import { buildTuiRows, type TuiGroupMode, type TuiRow } from './tuiModel.js';

export interface TuiState {
  readonly loading: boolean;
  readonly skills: readonly Skill[];
  readonly sets: readonly SkillSetSummary[];
  readonly rows: readonly TuiRow[];
  readonly groupMode: TuiGroupMode;
  readonly selectedIndex: number;
  readonly searchQuery: string;
  readonly isSearching: boolean;
  readonly statusMessage: string | null;
  readonly isError: boolean;
  readonly moveSelection: (delta: number) => void;
  readonly setGroupMode: (mode: TuiGroupMode) => void;
  readonly cycleGroupMode: () => void;
  readonly enterSearch: () => void;
  readonly exitSearch: () => void;
  readonly updateSearchQuery: (updater: (prev: string) => string) => void;
  readonly toggleSelected: () => Promise<void>;
  readonly refresh: () => Promise<void>;
}

const GROUP_ORDER: readonly TuiGroupMode[] = ['namespace', 'set', 'scope'];

export function useSkillBaseTui(service: SkillBaseService): TuiState {
  const [loading, setLoading] = useState(true);
  const [skills, setSkills] = useState<readonly Skill[]>([]);
  const [sets, setSets] = useState<readonly SkillSetSummary[]>([]);
  const [groupMode, setGroupModeState] = useState<TuiGroupMode>('namespace');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const mountedRef = useRef(true);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      const [skillsResult, setsResult] = await Promise.all([
        service.discoverSkills({ signal }),
        service.listSets(),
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
    () => buildTuiRows(skills, sets, groupMode, searchQuery),
    [skills, sets, groupMode, searchQuery],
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
    setGroupModeState((prev) => {
      const idx = GROUP_ORDER.indexOf(prev);
      const next = GROUP_ORDER[(idx + 1) % GROUP_ORDER.length]!;
      setStatusMessage(`Grouped by ${next}.`);
      setIsError(false);
      return next;
    });
    setSelectedIndex(0);
  }, []);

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

  const toggleSelected = useCallback(async () => {
    const row = rows[clampedIndex];
    if (row === undefined) {
      return;
    }

    if (row.kind === 'skill') {
      const { skill } = row;
      if (skill.status === 'conflict') {
        setStatusMessage(
          `Conflict on "${skill.name}". Run: skillbase resolve ${skill.name} --keep active|disabled`,
        );
        setIsError(true);
        return;
      }

      const result =
        skill.status === 'enabled'
          ? await service.disableSkill(skill.name, { scopeFilter: skill.scopeId })
          : await service.enableSkill(skill.name, { scopeFilter: skill.scopeId });

      if (!mountedRef.current) {
        return;
      }

      if (!result.ok) {
        setStatusMessage(result.error.message);
        setIsError(true);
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
    if (row.groupType === 'namespace') {
      const shouldDisable = row.enabledCount > 0;
      const result = shouldDisable
        ? await service.disableNamespace(row.groupKey)
        : await service.enableNamespace(row.groupKey);
      if (!mountedRef.current) {
        return;
      }
      if (!result.ok) {
        setStatusMessage(result.error.message);
        setIsError(true);
      } else {
        setStatusMessage(
          `${shouldDisable ? 'Disabled' : 'Enabled'} namespace "${row.label}": ${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts.`,
        );
        setIsError(result.value.conflicts.length > 0);
      }
      await loadData();
      return;
    }

    if (row.groupType === 'set' && row.groupKey !== '(no set)') {
      const shouldDisable = row.enabledCount > 0;
      const result = shouldDisable
        ? await service.disableSet(row.groupKey)
        : await service.enableSet(row.groupKey);
      if (!mountedRef.current) {
        return;
      }
      if (!result.ok) {
        setStatusMessage(result.error.message);
        setIsError(true);
      } else {
        setStatusMessage(
          `${shouldDisable ? 'Disabled' : 'Enabled'} set "${row.label}": ${result.value.succeeded.length} changed, ${result.value.conflicts.length} conflicts.`,
        );
        setIsError(result.value.conflicts.length > 0);
      }
      await loadData();
      return;
    }

    setStatusMessage('Select an individual skill to toggle within a scope.');
    setIsError(false);
  }, [clampedIndex, loadData, rows, service]);

  const refresh = useCallback(async () => {
    setStatusMessage('Refreshed skills.');
    setIsError(false);
    await loadData();
  }, [loadData]);

  return {
    loading,
    skills,
    sets,
    rows,
    groupMode,
    selectedIndex: clampedIndex,
    searchQuery,
    isSearching,
    statusMessage,
    isError,
    moveSelection,
    setGroupMode,
    cycleGroupMode,
    enterSearch,
    exitSearch,
    updateSearchQuery,
    toggleSelected,
    refresh,
  };
}
