import React from 'react';
import { Box, Text } from 'ink';
import type {
  PendingBatchConflicts,
  PendingDelete,
  PendingMove,
  PendingResolve,
} from './useSkillBaseTui.js';

export interface StatusFooterProps {
  readonly statusMessage: string | null;
  readonly isError: boolean;
  readonly isSearching: boolean;
  readonly pendingDelete: PendingDelete | null;
  readonly pendingMove?: PendingMove | null;
  readonly pendingResolve?: PendingResolve | null;
  readonly pendingBatchConflicts?: PendingBatchConflicts | null;
}

function formatDeletePrompt(pending: PendingDelete): string {
  if (pending.kind === 'confirm-skill') {
    const extras: string[] = [pending.skill.scopeLabel];
    if (pending.skill.status === 'conflict') {
      extras.push('conflicted copy: removes only this copy');
    }
    if (pending.skill.isSymlink) {
      extras.push('symlink only; target kept');
    }
    return `Delete "${pending.skill.name}" (${extras.join(' | ')})? [y] Confirm • [n/Esc] Cancel`;
  }

  if (pending.kind === 'choose-set-delete') {
    return `Delete set "${pending.setName}"? [s] Set definition only (keep files) • [k] Delete skills on disk • [n/Esc] Cancel`;
  }

  if (pending.kind === 'confirm-set-skills') {
    if (pending.isFilteredSubset) {
      return `Delete skills in set "${pending.setName}"? [f] Delete ${pending.filteredCount} filtered • [a] Delete all ${pending.totalCount} • [n/Esc] Cancel`;
    }
    return `Permanently delete ${pending.totalCount} skill(s) in set "${pending.setName}"? [y] Confirm • [n/Esc] Cancel`;
  }

  const warnPrefix = pending.groupType === 'scope' ? 'WARNING: ' : '';
  if (pending.isFilteredSubset) {
    return `${warnPrefix}Delete in "${pending.label}"? [f] Delete ${pending.filteredCount} filtered • [a] Delete all ${pending.totalCount} • [n/Esc] Cancel`;
  }
  return `${warnPrefix}Permanently delete ${pending.totalCount} skill(s) in "${pending.label}"? [y] Confirm • [n/Esc] Cancel`;
}

function formatBatchConflictPrompt(pending: PendingBatchConflicts): string {
  const item = pending.items[pending.currentIndex];
  if (item === undefined) {
    return '';
  }
  const choices = item.candidates.map((id, idx) => `[${idx + 1}] ${id}`).join(' • ');
  return `Conflict (${pending.currentIndex + 1}/${pending.items.length}) on "${item.skillName}": ${choices} • [s] Skip • [Esc] Cancel`;
}

export function StatusFooter(props: StatusFooterProps): React.ReactElement {
  const {
    statusMessage,
    isError,
    isSearching,
    pendingDelete,
    pendingMove = null,
    pendingResolve = null,
    pendingBatchConflicts = null,
  } = props;

  return (
    <Box flexDirection="column" paddingX={1} marginTop={1}>
      {pendingDelete !== null ? (
        <Text bold color="red">
          {formatDeletePrompt(pendingDelete)}
        </Text>
      ) : pendingMove !== null ? (
        <Text bold color="cyan">
          {`Move "${pendingMove.label}" to: ${pendingMove.targetScopes.map((s, i) => `[${i + 1}] ${s.label}`).join(' • ')} • [Esc] Cancel`}
        </Text>
      ) : pendingBatchConflicts !== null ? (
        <Text bold color="yellow">
          {formatBatchConflictPrompt(pendingBatchConflicts)}
        </Text>
      ) : pendingResolve !== null ? (
        <Text bold color="yellow">
          {pendingResolve.kind === 'namespace'
            ? `Resolve conflicts in "${pendingResolve.label}"? [n] Keep newer • [o] Keep older • [Esc] Cancel`
            : pendingResolve.candidates.length > 0
              ? `Resolve conflict for "${pendingResolve.skill.name}"? ${pendingResolve.candidates.map((id, i) => `[${i + 1}] Keep ${id}`).join(' • ')} • [n] Newer • [o] Older • [Esc] Cancel`
              : `Resolve conflict for "${pendingResolve.skill.name}"? [n] Keep newer • [o] Keep older • [Esc] Cancel`}
        </Text>
      ) : statusMessage !== null ? (
        <Text color={isError ? 'yellow' : 'green'}>{statusMessage}</Text>
      ) : null}
      <Text color="gray">
        {pendingDelete !== null
          ? 'Confirm deletion or press n/Esc to cancel'
          : pendingMove !== null
            ? 'Press number to choose target scope or Esc to cancel'
            : pendingBatchConflicts !== null
              ? 'Press number to choose copy, s to skip, or Esc to cancel'
              : pendingResolve !== null
                ? pendingResolve.kind === 'skill' && pendingResolve.candidates.length > 0
                  ? 'Choose [1-9] copy, [n] newer, [o] older, or press Esc to cancel'
                  : 'Choose [n] newer, [o] older, or press Esc to cancel'
                : isSearching
                  ? 'Type to filter • Enter/Esc done • Backspace delete'
                  : '↑/↓ move • Enter/i details • Space toggle • m move • x resolve • d delete • / search • f filter • Tab/1-3 group • r refresh • q quit'}
      </Text>
    </Box>
  );
}
