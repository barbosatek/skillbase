import React from 'react';
import { Box, Text } from 'ink';
import { formatInvocationCompactLabel, formatSkillModifiedDate } from '@skillbase/core';
import type { TuiRow } from './tuiModel.js';

export interface SkillRowProps {
  readonly row: TuiRow;
  readonly isSelected: boolean;
}

export function SkillRow(props: SkillRowProps): React.ReactElement {
  const { row, isSelected } = props;
  const cursor = isSelected ? '❯' : ' ';

  if (row.kind === 'group') {
    const conflictTag =
      row.conflictCount > 0
        ? ` ▲ ${row.conflictCount} conflict${row.conflictCount === 1 ? '' : 's'}`
        : '';
    return (
      <Box paddingX={1}>
        <Text bold color={isSelected ? 'cyan' : 'white'}>
          {cursor} ▸ {row.label} ({row.enabledCount}/{row.totalCount} active{conflictTag})
        </Text>
      </Box>
    );
  }

  const { skill } = row;
  const icon = skill.physicalState === 'active' ? '●' : '○';
  const iconColor = skill.isConflicted
    ? 'yellow'
    : skill.physicalState === 'active'
      ? 'green'
      : 'gray';

  const badges: string[] = [skill.scopeLabel, formatInvocationCompactLabel(skill.invocationMode)];
  if (skill.sets.length > 0) {
    badges.push(`sets:${skill.sets.join(',')}`);
  }
  if (skill.shadowedBy !== null) {
    badges.push(`shadowed by ${skill.shadowedBy.shadowedByScopeLabel}`);
  }
  if (skill.explanationStatus === 'stale') {
    badges.push('stale');
  }
  if (skill.isConflicted) {
    if (skill.conflictKind === 'same-namespace') {
      const formattedDate = formatSkillModifiedDate(skill.modifiedAtMs);
      if (formattedDate !== null) {
        badges.push(`dup ${formattedDate}`);
      }
    }
    badges.push('CONFLICT');
  }

  return (
    <Box paddingX={1}>
      <Text color={isSelected ? 'cyan' : undefined}>{cursor} </Text>
      <Text color={iconColor}>
        {icon}
        {skill.isConflicted ? '▲ ' : ' '}
      </Text>
      <Text bold={isSelected} color={isSelected ? 'cyan' : 'white'}>
        {skill.name}
      </Text>
      <Text color="gray"> ({badges.join(' | ')})</Text>
    </Box>
  );
}
