import React from 'react';
import { Box, Text } from 'ink';
import {
  formatInvocationCompactLabel,
  formatSkillModifiedDate,
  UNASSIGNED_NAMESPACE,
  type NamespaceGuide,
} from '@skillbase/core';
import type { TuiRow } from './tuiModel.js';

export interface DetailPaneProps {
  readonly row: TuiRow;
  readonly namespaceGuides: Readonly<Record<string, NamespaceGuide>>;
}

export function DetailPane(props: DetailPaneProps): React.ReactElement {
  const { row, namespaceGuides } = props;

  if (row.kind === 'group') {
    if (row.groupType !== 'namespace') {
      return (
        <Box
          flexDirection="column"
          borderStyle="round"
          borderColor="gray"
          paddingX={1}
          marginTop={1}
        >
          <Text bold color="cyan">
            {row.label} ({row.enabledCount}/{row.totalCount} active)
          </Text>
          <Text color="gray">
            Select an individual skill or switch to Namespace view ([1]) to read explanations.
          </Text>
        </Box>
      );
    }

    const guide = namespaceGuides[row.groupKey] ?? null;
    const heading = guide?.authorDisplayName ?? row.label;
    return (
      <Box flexDirection="column" borderStyle="round" borderColor="cyan" paddingX={1} marginTop={1}>
        <Text bold color="cyan">
          {heading} ({row.label})
        </Text>
        {guide === null ? (
          <Text color="yellow">
            No namespace guide yet. Run /skillbase-setup {row.label} to generate.
          </Text>
        ) : (
          <>
            {guide.aliases.length > 0 ? (
              <Text color="gray">Aliases: {guide.aliases.join(', ')}</Text>
            ) : null}
            {guide.suggestedWorkflow.length > 0 ? (
              <Box flexDirection="column" marginTop={1}>
                <Text bold>Suggested Workflow:</Text>
                {guide.suggestedWorkflow.map((step, index) => (
                  <Text key={`${index}-${step}`}> {step}</Text>
                ))}
              </Box>
            ) : null}
          </>
        )}
      </Box>
    );
  }

  const { skill } = row;
  const explanation = skill.explanation;
  const modifiedDate = formatSkillModifiedDate(skill.modifiedAtMs);

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="cyan" paddingX={1} marginTop={1}>
      <Text bold color="cyan">
        {skill.name} ({skill.namespace ?? UNASSIGNED_NAMESPACE} • Install: {skill.scopeLabel} •
        Invoke: {formatInvocationCompactLabel(skill.invocationMode)} • {skill.physicalState})
      </Text>
      {skill.isConflicted ? (
        <Text color="yellow">
          Conflict ({skill.conflictKind ?? 'conflict'}):{' '}
          {skill.conflictingPeerIds.length > 0
            ? `competes with ${skill.conflictingPeerIds.join(', ')}`
            : `duplicate copy${modifiedDate !== null ? ` (modified ${modifiedDate})` : ''}`}
        </Text>
      ) : null}
      {skill.explanationStatus === 'missing' || explanation === null ? (
        <>
          <Text color="yellow">
            No explanation stored. Run /skillbase-setup {skill.name} in your harness to generate.
          </Text>
          {skill.description !== null ? (
            <Text color="gray">Frontmatter: {skill.description}</Text>
          ) : null}
        </>
      ) : (
        <>
          {skill.explanationStatus === 'stale' ? (
            <Text color="yellow">
              Stale explanation: SKILL.md changed. Run /skillbase-setup {skill.name} to refresh.
            </Text>
          ) : null}
          <Text>{explanation.summary}</Text>
          {explanation.whenToUse.length > 0 ? (
            <Text color="cyan">
              {skill.invocationMode === 'model-only' ? 'Agent triggers when: ' : 'When to use: '}
              {explanation.whenToUse[0]}
            </Text>
          ) : null}
          {explanation.taskGroup !== null ? (
            <Text color="gray">Task Group: {explanation.taskGroup}</Text>
          ) : null}
          {explanation.docsRead.length > 0 ? (
            <Text color="gray">
              Reads: {explanation.docsRead.map((doc) => `${doc.path} — ${doc.purpose}`).join('; ')}
            </Text>
          ) : null}
          {explanation.docsWritten.length > 0 ? (
            <Text color="gray">
              Writes:{' '}
              {explanation.docsWritten.map((doc) => `${doc.path} — ${doc.purpose}`).join('; ')}
            </Text>
          ) : null}
          {explanation.platformLimits.length > 0 ? (
            <Text color="gray">Limits: {explanation.platformLimits.join('; ')}</Text>
          ) : null}
          {explanation.examples.length > 0 ? (
            <Text color="green">Example: {explanation.examples[0]}</Text>
          ) : null}
        </>
      )}
    </Box>
  );
}
