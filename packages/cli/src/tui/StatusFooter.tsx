import React from 'react';
import { Box, Text } from 'ink';

export interface StatusFooterProps {
  readonly statusMessage: string | null;
  readonly isError: boolean;
  readonly isSearching: boolean;
}

export function StatusFooter(props: StatusFooterProps): React.ReactElement {
  const { statusMessage, isError, isSearching } = props;

  return (
    <Box flexDirection="column" paddingX={1} marginTop={1}>
      {statusMessage !== null ? (
        <Text color={isError ? 'yellow' : 'green'}>{statusMessage}</Text>
      ) : null}
      <Text color="gray">
        {isSearching
          ? 'Type to filter • Enter/Esc done • Backspace delete'
          : '↑/↓ move • Space toggle • / search • f filter • Tab/1-3 group • r refresh • q quit'}
      </Text>
    </Box>
  );
}
