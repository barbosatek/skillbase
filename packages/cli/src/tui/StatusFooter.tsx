import React from 'react';
import { Box, Text } from 'ink';
import type { PendingDelete, PendingResolve } from './useSkillBaseTui.js';

export interface StatusFooterProps {
  readonly statusMessage: string | null;
  readonly isError: boolean;
  readonly isSearching: boolean;
  readonly pendingDelete: PendingDelete | null;
  readonly pendingResolve?: PendingResolve | null;
}

function formatDeletePrompt(pending: PendingDelete): string {
  if (pending.kind === 'confirm-skill') {
    const extras: string[] = [pending.skill.scopeLabel];
    if (pending.skill.status === 'conflict') {
      extras.push('conflict: removes active & disabled copies');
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

export function StatusFooter(props: StatusFooterProps): React.ReactElement {
  const { statusMessage, isError, isSearching, pendingDelete, pendingResolve = null } = props;

  return (
    <Box flexDirection="column" paddingX={1} marginTop={1}>
      {pendingDelete !== null ? (
        <Text bold color="red">
          {formatDeletePrompt(pendingDelete)}
        </Text>
      ) : pendingResolve !== null ? (
        <Text bold color="yellow">
          {pendingResolve.kind === 'namespace'
            ? `Resolve conflicts in "${pendingResolve.label}"? [n] Keep newer • [o] Keep older • [Esc] Cancel`
            : `Resolve conflict for "${pendingResolve.skill.name}"? [n] Keep newer • [o] Keep older • [Esc] Cancel`}
        </Text>
      ) : statusMessage !== null ? (
        <Text color={isError ? 'yellow' : 'green'}>{statusMessage}</Text>
      ) : null}
      <Text color="gray">
        {pendingDelete !== null
          ? 'Confirm deletion or press n/Esc to cancel'
          : pendingResolve !== null
            ? 'Choose [n] newer, [o] older, or press Esc to cancel'
            : isSearching
              ? 'Type to filter • Enter/Esc done • Backspace delete'
              : '↑/↓ move • Enter/i details • Space toggle • x resolve • d delete • / search • f filter • Tab/1-3 group • r refresh • q quit'}
      </Text>
    </Box>
  );
}
