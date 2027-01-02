import React, { useState } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { countUniqueConflicts, type SkillBaseService } from '@skillbase/core';
import { DetailPane } from './DetailPane.js';
import { FilterBar } from './FilterBar.js';
import { Header } from './Header.js';
import { SkillRow } from './SkillRow.js';
import { StatusFooter } from './StatusFooter.js';
import { useSkillBaseTui } from './useSkillBaseTui.js';

export interface AppProps {
  readonly service: SkillBaseService;
  readonly onExit?: () => void;
  readonly maxVisibleRows?: number;
}

export function App(props: AppProps): React.ReactElement {
  const { service, onExit, maxVisibleRows = 18 } = props;
  const { exit } = useApp();
  const tui = useSkillBaseTui(service);
  const [showHelp, setShowHelp] = useState(false);

  useInput((input, key) => {
    if (showHelp) {
      if (key.escape || input === '?' || input === 'q') {
        setShowHelp(false);
      }
      return;
    }
    if (tui.pendingBatchConflicts !== null) {
      if (key.escape) {
        tui.cancelBatchConflicts();
        return;
      }
      if (input === 's' || input === 'S') {
        void tui.chooseBatchConflictOption('skip');
        return;
      }
      const item = tui.pendingBatchConflicts.items[tui.pendingBatchConflicts.currentIndex];
      const numeric = Number.parseInt(input, 10);
      if (
        item !== undefined &&
        Number.isInteger(numeric) &&
        numeric >= 1 &&
        numeric <= item.candidates.length
      ) {
        void tui.chooseBatchConflictOption(item.candidates[numeric - 1]!);
      }
      return;
    }

    if (tui.pendingResolve !== null) {
      if (key.escape || input === 'c' || input === 'C') {
        tui.cancelResolve();
        return;
      }
      if (input === 'n' || input === 'N') {
        void tui.confirmResolveAction('newer');
        return;
      }
      if (input === 'o' || input === 'O') {
        void tui.confirmResolveAction('older');
        return;
      }
      if (tui.pendingResolve.kind === 'skill' && tui.pendingResolve.candidates.length > 0) {
        const numeric = Number.parseInt(input, 10);
        if (
          Number.isInteger(numeric) &&
          numeric >= 1 &&
          numeric <= tui.pendingResolve.candidates.length
        ) {
          void tui.confirmResolveAction(tui.pendingResolve.candidates[numeric - 1]!);
        }
      }
      return;
    }

    if (tui.pendingMove !== null) {
      if (key.escape) {
        tui.cancelMove();
        return;
      }
      const numeric = Number.parseInt(input, 10);
      if (
        Number.isInteger(numeric) &&
        numeric >= 1 &&
        numeric <= tui.pendingMove.targetScopes.length
      ) {
        void tui.confirmMoveTarget(tui.pendingMove.targetScopes[numeric - 1]!.label);
      }
      return;
    }

    if (tui.pendingDelete !== null) {
      if (input === 'n' || input === 'N' || key.escape) {
        tui.cancelDelete();
        return;
      }
      const pending = tui.pendingDelete;
      if (pending.kind === 'choose-set-delete') {
        if (input === 's' || input === 'S') {
          void tui.confirmDeleteAction('set-only');
        } else if (input === 'k' || input === 'K') {
          void tui.confirmDeleteAction('set-skills');
        }
        return;
      }
      if (
        (pending.kind === 'confirm-group' || pending.kind === 'confirm-set-skills') &&
        pending.isFilteredSubset
      ) {
        if (input === 'f' || input === 'F') {
          void tui.confirmDeleteAction('filtered');
        } else if (input === 'a' || input === 'A') {
          void tui.confirmDeleteAction('all');
        }
        return;
      }
      if (input === 'y' || input === 'Y') {
        void tui.confirmDeleteAction('confirm');
      }
      return;
    }

    if (tui.isSearching) {
      if (key.return || key.escape || input === '\n' || input === '\r') {
        tui.exitSearch();
        return;
      }
      if (key.backspace || key.delete) {
        tui.updateSearchQuery((prev) => prev.slice(0, -1));
        return;
      }
      if (!key.ctrl && !key.meta && input.length > 0) {
        const sanitized = input.replace(/[\r\n]+/g, '');
        if (sanitized.length > 0) {
          tui.updateSearchQuery((prev) => prev + sanitized);
        }
      }
      return;
    }

    if (input === 'q' || (key.ctrl && input === 'c')) {
      exit();
      onExit?.();
      return;
    }

    if (key.upArrow || input === 'k') {
      tui.moveSelection(-1);
      return;
    }

    if (key.downArrow || input === 'j') {
      tui.moveSelection(1);
      return;
    }

    if (input === '/') {
      tui.enterSearch();
      return;
    }

    if (key.escape && tui.searchQuery.length > 0) {
      tui.updateSearchQuery(() => '');
      return;
    }

    if (key.tab) {
      tui.cycleGroupMode();
      return;
    }

    if (input === '1') {
      tui.setGroupMode('namespace');
      return;
    }
    if (input === '2') {
      tui.setGroupMode('set');
      return;
    }
    if (input === '3') {
      tui.setGroupMode('scope');
      return;
    }

    if (input === ' ') {
      void tui.toggleSelected();
      return;
    }

    if (key.return || input === 'i') {
      tui.toggleDetails();
      return;
    }

    if (input === 'f') {
      tui.cycleInvocationFilter();
      return;
    }

    if (input === 'd') {
      tui.requestDeleteSelected();
      return;
    }

    if (input === 'm') {
      void tui.requestMoveSelected();
      return;
    }

    if (input === 'x') {
      tui.requestResolveSelected();
      return;
    }

    if (input === '?') {
      setShowHelp(true);
      return;
    }

    if (input === 'r') {
      void tui.refresh();
    }
  });

  const enabledCount = tui.skills.filter((s) => s.physicalState === 'active').length;
  const disabledCount = tui.skills.filter((s) => s.physicalState === 'disabled').length;
  const conflictCount = countUniqueConflicts(tui.skills);

  const start = Math.max(
    0,
    Math.min(
      tui.selectedIndex - Math.floor(maxVisibleRows / 2),
      Math.max(0, tui.rows.length - maxVisibleRows),
    ),
  );
  const visibleRows = tui.rows.slice(start, start + maxVisibleRows);
  const selectedRow = tui.rows[tui.selectedIndex];

  return (
    <Box flexDirection="column">
      <Header
        enabledCount={enabledCount}
        disabledCount={disabledCount}
        conflictCount={conflictCount}
        groupMode={tui.groupMode}
        invocationFilter={tui.invocationFilter}
      />
      <FilterBar query={tui.searchQuery} isSearching={tui.isSearching} />
      <Box flexDirection="column" marginTop={1}>
        {tui.loading ? (
          <Box paddingX={1}>
            <Text color="gray">Loading skills...</Text>
          </Box>
        ) : visibleRows.length === 0 ? (
          <Box paddingX={1}>
            <Text color="gray">No matching skills found.</Text>
          </Box>
        ) : (
          visibleRows.map((row, offset) => (
            <SkillRow key={row.id} row={row} isSelected={start + offset === tui.selectedIndex} />
          ))
        )}
      </Box>
      {showHelp ? (
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="cyan"
          paddingX={1}
          marginTop={1}
        >
          <Text bold color="cyan">
            Keyboard Shortcuts (? or Esc to close)
          </Text>
          <Text>
            ↑/↓ or j/k move • Space toggle • Enter/i details • / search • f invocation filter
          </Text>
          <Text>
            m move scope • x resolve conflict • d delete • Tab / 1-3 group • r refresh • q quit
          </Text>
        </Box>
      ) : tui.showDetails && selectedRow !== undefined ? (
        <DetailPane row={selectedRow} namespaceGuides={tui.namespaceGuides} />
      ) : null}
      <StatusFooter
        statusMessage={tui.statusMessage}
        isError={tui.isError}
        isSearching={tui.isSearching}
        pendingDelete={tui.pendingDelete}
        pendingMove={tui.pendingMove}
        pendingResolve={tui.pendingResolve}
        pendingBatchConflicts={tui.pendingBatchConflicts}
      />
    </Box>
  );
}
