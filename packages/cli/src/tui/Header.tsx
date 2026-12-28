import React from 'react';
import { Box, Text } from 'ink';
import type { TuiGroupMode } from './tuiModel.js';

export interface HeaderProps {
  readonly enabledCount: number;
  readonly disabledCount: number;
  readonly conflictCount: number;
  readonly groupMode: TuiGroupMode;
}

export function Header(props: HeaderProps): React.ReactElement {
  const { enabledCount, disabledCount, conflictCount, groupMode } = props;

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="cyan" paddingX={1}>
      <Box justifyContent="space-between">
        <Text bold color="cyan">
          SkillBase
        </Text>
        <Box gap={2}>
          <Text color="green">● {enabledCount} enabled</Text>
          <Text color="gray">○ {disabledCount} disabled</Text>
          {conflictCount > 0 ? <Text color="yellow">▲ {conflictCount} conflicts</Text> : null}
        </Box>
      </Box>
      <Box gap={2}>
        <Text bold={groupMode === 'namespace'} color={groupMode === 'namespace' ? 'cyan' : 'gray'}>
          [1] Namespace
        </Text>
        <Text bold={groupMode === 'set'} color={groupMode === 'set' ? 'cyan' : 'gray'}>
          [2] Skill Set
        </Text>
        <Text bold={groupMode === 'scope'} color={groupMode === 'scope' ? 'cyan' : 'gray'}>
          [3] Scope
        </Text>
      </Box>
    </Box>
  );
}
