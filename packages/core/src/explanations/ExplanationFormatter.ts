import type { NamespaceGuideResult, Skill } from '../domain/types.js';

export function formatSkillExplanationMarkdown(skill: Skill): string {
  const lines: string[] = [];
  const nsLabel = skill.namespace ?? 'unassigned';

  lines.push(`# ${skill.name}`);
  lines.push('');
  lines.push(
    `**Namespace:** \`${nsLabel}\` • **Scope:** \`${skill.scopeLabel}\` • **Status:** \`${skill.status}\` • **Invocation:** \`${skill.invocationMode}\``,
  );

  if (skill.explanationStatus === 'missing' || skill.explanation === null) {
    lines.push('');
    lines.push(
      '> No SkillBase explanation is stored for this skill yet. Run `/skillbase-setup ' +
        `${skill.name}\` in your agent harness to generate one.`,
    );
    if (skill.description !== null) {
      lines.push('');
      lines.push(`**Frontmatter description:** ${skill.description}`);
    }
    return `${lines.join('\n')}\n`;
  }

  if (skill.explanationStatus === 'stale') {
    lines.push('');
    lines.push(
      `> **Stale explanation:** \`SKILL.md\` changed since this explanation was generated. Run \`/skillbase-setup ${skill.name}\` to refresh.`,
    );
  }

  const exp = skill.explanation;
  lines.push('');
  lines.push(exp.summary);

  if (exp.whenToUse.length > 0) {
    lines.push('');
    lines.push(
      skill.invocationMode === 'model-only'
        ? '## When the Agent Triggers This'
        : '## When to Use',
    );
    for (const item of exp.whenToUse) {
      lines.push(`- ${item}`);
    }
  }

  if (exp.howItWorks.length > 0) {
    lines.push('');
    lines.push('## How It Works');
    exp.howItWorks.forEach((step, idx) => {
      lines.push(`${idx + 1}. ${step}`);
    });
  }

  if (exp.taskGroup !== null) {
    lines.push('');
    lines.push(`**Task Group:** ${exp.taskGroup}`);
  }
  if (exp.docsRead.length > 0) {
    lines.push('');
    lines.push('## Reads');
    for (const doc of exp.docsRead) {
      lines.push(`- \`${doc.path}\` — ${doc.purpose}`);
    }
  }
  if (exp.docsWritten.length > 0) {
    lines.push('');
    lines.push('## Writes');
    for (const doc of exp.docsWritten) {
      lines.push(`- \`${doc.path}\` — ${doc.purpose}`);
    }
  }
  if (exp.platformLimits.length > 0) {
    lines.push('');
    lines.push('## Platform Limits');
    for (const limit of exp.platformLimits) {
      lines.push(`- ${limit}`);
    }
  }
  if (exp.differences.length > 0) {
    lines.push('');
    lines.push('## Differences from Similar Skills');
    for (const diff of exp.differences) {
      lines.push(`- ${diff}`);
    }
  }
  if (exp.examples.length > 0) {
    lines.push('');
    lines.push('## Examples');
    for (const example of exp.examples) {
      lines.push(`- \`${example}\``);
    }
  }

  lines.push('');
  lines.push(`*Updated: ${exp.updatedAt}*`);
  return `${lines.join('\n')}\n`;
}

export function formatNamespaceGuideMarkdown(result: NamespaceGuideResult): string {
  const { namespace, guide, skills } = result;
  const heading = guide?.authorDisplayName ?? namespace;
  const lines: string[] = [`# ${heading}`, ''];

  const uniqueSkillCount = new Set(skills.map((s) => `${s.scopeId}\0${s.name}`)).size;
  const meta: string[] = [`**Source:** \`${namespace}\``, `**Skills:** ${uniqueSkillCount}`];
  if (guide !== null && guide.aliases.length > 0) {
    meta.push(`**Aliases:** ${guide.aliases.join(', ')}`);
  }
  lines.push(meta.join(' • '));

  const staleCount = skills.filter((s) => s.explanationStatus === 'stale').length;
  const missingCount = skills.filter((s) => s.explanationStatus === 'missing').length;
  if (missingCount > 0 || staleCount > 0) {
    lines.push('');
    lines.push(
      `> ${missingCount} missing, ${staleCount} stale explanations. Run \`/skillbase-setup ${namespace}\` to update.`,
    );
  }

  const grouped = new Map<string, Skill[]>();
  for (const skill of skills) {
    const groupName = skill.explanation?.taskGroup ?? 'Uncategorized';
    const list = grouped.get(groupName) ?? [];
    list.push(skill);
    grouped.set(groupName, list);
  }

  const sortedGroups = [...grouped.keys()].sort((a, b) => {
    if (a === 'Uncategorized') return 1;
    if (b === 'Uncategorized') return -1;
    return a.localeCompare(b);
  });

  for (const groupName of sortedGroups) {
    lines.push('');
    lines.push(`## ${groupName}`);
    lines.push('');
    lines.push('| Skill | Explanation |');
    lines.push('| --- | --- |');
    for (const skill of grouped.get(groupName) ?? []) {
      const summary =
        skill.explanation?.summary ?? skill.description ?? '*(no explanation yet)*';
      const statusTag =
        skill.explanationStatus === 'stale'
          ? ' *(stale)*'
          : skill.explanationStatus === 'missing'
            ? ' *(unexplained)*'
            : '';
      lines.push(`| \`${skill.name}\` | ${summary.replace(/\|/g, '\\|')}${statusTag} |`);
    }
  }

  if (guide !== null && guide.suggestedWorkflow.length > 0) {
    lines.push('');
    lines.push('## Suggested Workflow');
    lines.push('');
    for (const step of guide.suggestedWorkflow) {
      lines.push(`- ${step}`);
    }
  }

  return `${lines.join('\n')}\n`;
}
