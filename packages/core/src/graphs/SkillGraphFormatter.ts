import type { NamespaceGraphResult, NamespaceSkillGraph } from '../domain/types.js';

function sanitizeMermaidId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_]/g, '_');
}

function nonEmptyText(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function formatSkillGraphMermaid(graph: NamespaceSkillGraph): string {
  const lines: string[] = ['flowchart LR'];

  for (const layer of graph.layers) {
    const layerNodes = graph.nodes
      .filter((node) => node.layer === layer.id)
      .sort((a, b) => a.order - b.order);
    if (layerNodes.length === 0) {
      continue;
    }
    const safeLayerId = sanitizeMermaidId(layer.id);
    const safeLabel = layer.label.replace(/"/g, "'");
    lines.push(`  subgraph ${safeLayerId}["${safeLabel}"]`);
    for (const node of layerNodes) {
      lines.push(`    ${sanitizeMermaidId(node.id)}["/${node.id}"]`);
    }
    lines.push('  end');
  }

  for (const edge of graph.edges) {
    const arrow = edge.kind === 'invokes' ? '==>' : edge.kind === 'flows-into' ? '-->' : '-.->';
    const safeEdgeLabel = edge.label.replace(/"/g, "'");
    lines.push(
      `  ${sanitizeMermaidId(edge.from)} ${arrow}|"${edge.kind}: ${safeEdgeLabel}"| ${sanitizeMermaidId(edge.to)}`,
    );
  }

  return `${lines.join('\n')}\n`;
}

export function formatNamespaceGraphMarkdown(result: NamespaceGraphResult): string {
  const { namespace, status, graph, skills } = result;
  const heading = graph?.authorDisplayName ?? namespace;
  const lines: string[] = [`# ${heading} — Skill Graph`, ''];

  const uniqueSkillCount = new Set(skills.map((s) => `${s.scopeId}\0${s.name}`)).size;
  lines.push(
    `**Namespace:** \`${namespace}\` • **Skills:** ${uniqueSkillCount} • **Graph Status:** \`${status}\``,
  );

  if (status === 'missing' || graph === null) {
    lines.push('');
    lines.push(
      `> No SkillBase graph is stored for this namespace yet. Run \`/skillbase-setup ${namespace}\` in your agent harness to generate one.`,
    );
    return `${lines.join('\n')}\n`;
  }

  if (status === 'stale') {
    lines.push('');
    lines.push(
      `> **Stale graph:** One or more skills in \`${namespace}\` changed since this graph was generated. Run \`/skillbase-setup ${namespace}\` to refresh.`,
    );
  }

  lines.push('');
  lines.push(`## Mental Model: ${graph.mentalModel.headline}`);
  lines.push('');
  lines.push(graph.mentalModel.summary);

  const metaParts: string[] = [];
  if (graph.mentalModel.routerSkill !== null) {
    metaParts.push(`**Router:** \`/${graph.mentalModel.routerSkill}\``);
  }
  if (graph.mentalModel.setupSkill !== null) {
    metaParts.push(`**Setup:** \`/${graph.mentalModel.setupSkill}\``);
  }
  if (metaParts.length > 0) {
    lines.push('');
    lines.push(metaParts.join(' • '));
  }

  if (graph.mentalModel.principles.length > 0) {
    lines.push('');
    lines.push('### Core Rules');
    for (const principle of graph.mentalModel.principles) {
      lines.push(`- ${principle}`);
    }
  }

  if (graph.journeys.length > 0) {
    lines.push('');
    lines.push('## Walkthrough Journeys');
    for (const journey of graph.journeys) {
      lines.push('');
      lines.push(`### ${journey.title}`);
      const category = nonEmptyText(journey.category);
      if (category !== null) {
        lines.push(`**Category:** ${category}`);
      }
      const tagline = nonEmptyText(journey.tagline);
      if (tagline !== null) {
        lines.push(`*${tagline}*`);
      }
      const userPrompt = nonEmptyText(journey.userPrompt);
      if (userPrompt !== null) {
        lines.push(`> "${userPrompt}"`);
      }
      journey.steps.forEach((step, idx) => {
        const invokesText =
          step.invokes.length > 0
            ? ` *(invokes ${step.invokes.map((s) => `\`/${s}\``).join(', ')})*`
            : '';
        lines.push(`${idx + 1}. **\`/${step.node}\`**${invokesText} — ${step.note}`);
        const prompt = nonEmptyText(step.prompt);
        if (prompt !== null) {
          lines.push(`   - **Prompt:** \`${prompt}\``);
        }
      });
    }
  }

  if (graph.edges.length > 0) {
    lines.push('');
    lines.push('## Skill Connections');
    lines.push('');
    lines.push('| From | Relation | To | Label |');
    lines.push('| --- | --- | --- | --- |');
    for (const edge of graph.edges) {
      lines.push(
        `| \`/${edge.from}\` | \`${edge.kind}\` | \`/${edge.to}\` | ${edge.label.replace(/\|/g, '\\|')} |`,
      );
    }
  }

  lines.push('');
  lines.push(`*Updated: ${graph.updatedAt}*`);
  return `${lines.join('\n')}\n`;
}
