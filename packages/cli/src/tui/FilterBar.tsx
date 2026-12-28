import React from 'react';
import { Box, Text } from 'ink';

export interface FilterBarProps {
  readonly query: string;
  readonly isSearching: boolean;
}

export function FilterBar(props: FilterBarProps): React.ReactElement {
  const { query, isSearching } = props;

  if (!isSearching && query.length === 0) {
    return (
      <Box paddingX={1}>
        <Text color="gray">Press / to search skills...</Text>
      </Box>
    );
  }

  return (
    <Box paddingX={1}>
      <Text color={isSearching ? 'cyan' : 'white'}>
        Search: {query}
        {isSearching ? '▌' : ''}
      </Text>
    </Box>
  );
}
