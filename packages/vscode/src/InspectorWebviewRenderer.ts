import type {
  InvocationFilter,
  NamespaceGraphResult,
  NamespaceGuideResult,
  Skill,
} from '@skillbase/core';
import {
  LEARN_FLOW_STYLES,
  renderLearnFlowScript,
  renderLearnFlowSection,
  resolveDefaultNamespaceSegment,
} from './LearnFlowWebviewRenderer.js';
import {
  renderSkillGraphScript,
  renderSkillGraphSection,
  SKILL_GRAPH_STYLES,
} from './SkillGraphWebviewRenderer.js';

export interface SkillInspectorRenderContext {
  readonly skill: Skill;
  readonly rawMarkdown: string;
  readonly shadowsLowerScopes: readonly Skill[];
  readonly nonce: string;
}

export interface NamespaceGuideRenderContext {
  readonly guideResult: NamespaceGuideResult;
  readonly graphResult?: NamespaceGraphResult;
  readonly allSkills: readonly Skill[];
  readonly invocationFilter: InvocationFilter;
  readonly nonce: string;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replaces slash-prefixed skill references (for example, `/grill-me`) in workflow
 * steps using a single-pass alternation regex so HTML attributes are never re-matched.
 */
export function linkifyWorkflowStep(
  step: string,
  skillsByName: ReadonlyMap<string, Skill>,
): string {
  const escaped = escapeHtml(step);
  if (skillsByName.size === 0) {
    return escaped;
  }

  const names = [...skillsByName.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`/(${names.map(escapeRegex).join('|')})(?![a-zA-Z0-9_-])`, 'g');

  return escaped.replace(pattern, (match, name: string) => {
    const skill = skillsByName.get(name);
    if (skill === undefined) {
      return match;
    }
    const dotClass =
      skill.status === 'enabled'
        ? 'dot-enabled'
        : skill.status === 'conflict'
          ? 'dot-conflict'
          : 'dot-disabled';
    return `<button class="workflow-chip" data-action="openSkillInspector" data-scope-id="${escapeHtml(skill.scopeId)}" data-skill-name="${escapeHtml(skill.name)}" title="Inspect ${escapeHtml(skill.name)} (${escapeHtml(skill.status)})"><span class="status-dot ${dotClass}"></span>/${escapeHtml(name)}</button>`;
  });
}

const SHARED_STYLES = `
:root { color-scheme: light dark; }
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 20px 24px 36px;
  font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  font-size: var(--vscode-font-size, 13px);
  color: var(--vscode-editor-foreground, #cccccc);
  background: var(--vscode-editor-background, #1e1e1e);
  line-height: 1.55;
}
.header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--vscode-panel-border, #3c3c3c);
}
h1 { margin: 0 0 6px; font-size: 20px; font-weight: 600; }
h2 { margin: 18px 0 8px; font-size: 14px; font-weight: 600; }
.meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.pill {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 999px; font-size: 11px;
  background: var(--vscode-badge-background, #3a3d41);
  color: var(--vscode-badge-foreground, #ffffff);
  border: 1px solid transparent;
}
.pill-link { cursor: pointer; }
.pill-link:hover { filter: brightness(1.12); }
.pill-warn { background: rgba(204, 167, 0, 0.2); border-color: var(--vscode-editorWarning-foreground, #cca700); color: var(--vscode-editor-foreground, #cccccc); }
.pill-danger { background: rgba(241, 76, 76, 0.2); border-color: var(--vscode-errorForeground, #f14c4c); color: var(--vscode-editor-foreground, #cccccc); }
.pill-ok { background: rgba(78, 201, 176, 0.18); border-color: #4ec9b0; color: var(--vscode-editor-foreground, #cccccc); }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
button {
  font-family: inherit; font-size: 12px; padding: 5px 11px; border-radius: 3px; cursor: pointer;
  border: 1px solid var(--vscode-button-border, transparent);
  background: var(--vscode-button-secondaryBackground, #3a3d41);
  color: var(--vscode-button-secondaryForeground, #ffffff);
}
button:hover { background: var(--vscode-button-secondaryHoverBackground, #45494e); }
button.primary { background: var(--vscode-button-background, #0e639c); color: var(--vscode-button-foreground, #ffffff); }
button.primary:hover { background: var(--vscode-button-hoverBackground, #1177bb); }
button.danger { background: rgba(241, 76, 76, 0.16); border-color: var(--vscode-errorForeground, #f14c4c); color: var(--vscode-editor-foreground, #ffffff); }
.banner {
  margin-top: 14px; padding: 10px 12px; border-radius: 4px;
  border: 1px solid var(--vscode-panel-border, #3c3c3c);
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
}
.banner-conflict { border-color: var(--vscode-errorForeground, #f14c4c); background: rgba(241, 76, 76, 0.12); }
.banner-warn { border-color: var(--vscode-editorWarning-foreground, #cca700); background: rgba(204, 167, 0, 0.12); }
.banner-info { border-color: var(--vscode-textLink-foreground, #3794ff); background: rgba(55, 148, 255, 0.1); }
.tabs { display: flex; gap: 4px; margin-top: 16px; border-bottom: 1px solid var(--vscode-panel-border, #3c3c3c); }
.tab-btn {
  background: transparent; border: none; border-bottom: 2px solid transparent;
  border-radius: 0; padding: 6px 12px; color: var(--vscode-descriptionForeground, #969696);
}
.tab-btn.active { border-bottom-color: var(--vscode-focusBorder, #007acc); color: var(--vscode-editor-foreground, #ffffff); font-weight: 600; }
.tab-panel.hidden { display: none; }
.summary { font-size: 14px; margin: 14px 0; }
.facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin: 12px 0; }
.fact-card {
  padding: 10px 12px; border-radius: 4px;
  background: var(--vscode-sideBar-background, #252526);
  border: 1px solid var(--vscode-panel-border, #3c3c3c);
}
.fact-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--vscode-descriptionForeground, #969696); margin-bottom: 4px; }
.code-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; margin: 6px 0; border-radius: 4px; background: var(--vscode-textCodeBlock-background, #252526); font-family: var(--vscode-editor-font-family, monospace); font-size: 12px; }
pre.raw-md {
  margin: 14px 0 0; padding: 14px; border-radius: 4px; overflow-x: auto;
  background: var(--vscode-textCodeBlock-background, #252526);
  border: 1px solid var(--vscode-panel-border, #3c3c3c);
  font-family: var(--vscode-editor-font-family, monospace); font-size: 12px; white-space: pre-wrap;
}
.workflow-list { list-style: none; padding: 0; margin: 8px 0; display: flex; flex-direction: column; gap: 6px; }
.workflow-item { padding: 8px 10px; border-radius: 4px; background: var(--vscode-sideBar-background, #252526); border: 1px solid var(--vscode-panel-border, #3c3c3c); }
.workflow-chip {
  display: inline-flex; align-items: center; gap: 5px; padding: 2px 7px; margin: 0 2px;
  border-radius: 4px; font-family: var(--vscode-editor-font-family, monospace); font-size: 12px;
}
.status-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
.dot-enabled { background: #4ec9b0; }
.dot-disabled { background: #858585; }
.dot-conflict { background: #f14c4c; }
.filter-pills { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0; }
.filter-pill.active { background: var(--vscode-button-background, #0e639c); color: var(--vscode-button-foreground, #ffffff); }
table { width: 100%; border-collapse: collapse; margin-top: 8px; }
th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--vscode-panel-border, #3c3c3c); vertical-align: top; }
th { font-size: 11px; text-transform: uppercase; color: var(--vscode-descriptionForeground, #969696); }
.skill-row.hidden { display: none; }
.legend { font-size: 11px; color: var(--vscode-descriptionForeground, #969696); display: flex; gap: 10px; align-items: center; }
`;

export function renderSkillInspectorHtml(ctx: SkillInspectorRenderContext): string {
  const { skill, rawMarkdown, shadowsLowerScopes, nonce } = ctx;
  const nsLabel = skill.namespace ?? 'unassigned';
  const defaultToRaw = skill.explanation === null;
  const explainCmd = `/skillbase-setup ${skill.name}`;

  const conflictBanner =
    skill.status === 'conflict'
      ? `<div class="banner banner-conflict">
          <div>
            <strong>Active / Disabled Conflict</strong><br/>
            <span>Active: <code>${escapeHtml(skill.activePath)}</code></span><br/>
            <span>Disabled: <code>${escapeHtml(skill.disabledPath)}</code></span>
          </div>
          <div class="actions">
            <button class="primary" data-action="resolveConflict" data-keep="active">Keep Active</button>
            <button data-action="resolveConflict" data-keep="disabled">Keep Disabled</button>
          </div>
        </div>`
      : '';

  const shadowedBanner =
    skill.shadowedBy !== null
      ? `<div class="banner banner-info">
          <span>Shadowed by higher-precedence scope <strong>${escapeHtml(skill.shadowedBy.shadowedByScopeLabel)}</strong>.</span>
          <button data-action="openSkillInspector" data-scope-id="${escapeHtml(skill.shadowedBy.shadowedByScopeId)}" data-skill-name="${escapeHtml(skill.name)}">Jump to Active Copy</button>
        </div>`
      : '';

  const shadowingBanner =
    shadowsLowerScopes.length > 0
      ? `<div class="banner banner-info">
          <span>This copy shadows lower-precedence copies in: ${shadowsLowerScopes.map((s) => `<strong>${escapeHtml(s.scopeLabel)}</strong>`).join(', ')}.</span>
          <button data-action="openSkillInspector" data-scope-id="${escapeHtml(shadowsLowerScopes[0]!.scopeId)}" data-skill-name="${escapeHtml(shadowsLowerScopes[0]!.name)}">View Shadowed Copy</button>
        </div>`
      : '';

  const explanationBanner =
    skill.explanationStatus === 'missing'
      ? `<div class="banner banner-warn">
          <span>No SkillBase explanation yet. Run <code>${escapeHtml(explainCmd)}</code> in your harness.</span>
          <button data-copy="${escapeHtml(explainCmd)}">Copy Command</button>
        </div>`
      : skill.explanationStatus === 'stale'
        ? `<div class="banner banner-warn">
            <span><strong>Stale explanation:</strong> <code>SKILL.md</code> changed since this explanation was generated.</span>
            <button data-copy="${escapeHtml(explainCmd)}">Copy Refresh Command</button>
          </div>`
        : '';

  const exp = skill.explanation;
  const isReadOnly =
    exp !== null &&
    (exp.externalWrites.length === 0 ||
      (exp.externalWrites.length === 1 && exp.externalWrites[0]?.toLowerCase() === 'none'));

  const explanationSection =
    exp === null
      ? `<p class="summary">${escapeHtml(skill.description ?? 'No explanation stored yet. Switch to Raw SKILL.md to inspect the skill instructions directly.')}</p>`
      : `<p class="summary">${escapeHtml(exp.summary)}</p>
        ${
          exp.whenToUse.length > 0
            ? `<h2>${skill.invocationMode === 'model-only' ? 'When the Agent Triggers This' : 'When to Use'}</h2><ul>${exp.whenToUse.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
            : ''
        }
        ${
          exp.howItWorks.length > 0
            ? `<h2>How It Works</h2><ol>${exp.howItWorks.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>`
            : ''
        }
        <div class="facts">
          <div class="fact-card">
            <div class="fact-label">Produces</div>
            <div>${escapeHtml(exp.produces ?? 'None specified')}</div>
          </div>
          <div class="fact-card">
            <div class="fact-label">Task Group</div>
            <div>${escapeHtml(exp.taskGroup ?? 'Uncategorized')}</div>
          </div>
          <div class="fact-card">
            <div class="fact-label">External Writes</div>
            <div>${isReadOnly ? '<span class="pill pill-ok">Read-only (none)</span>' : exp.externalWrites.map((w) => `<span class="pill pill-warn">${escapeHtml(w)}</span>`).join(' ')}</div>
          </div>
        </div>
        ${
          exp.platformLimits.length > 0
            ? `<h2>Platform Limits</h2><ul>${exp.platformLimits.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`
            : ''
        }
        ${
          exp.differences.length > 0
            ? `<h2>Differences from Similar Skills</h2><ul>${exp.differences.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>`
            : ''
        }
        ${
          exp.examples.length > 0
            ? `<h2>Examples</h2>${exp.examples
                .map(
                  (ex) =>
                    `<div class="code-row"><span>${escapeHtml(ex)}</span><button data-copy="${escapeHtml(ex)}">Copy</button></div>`,
                )
                .join('')}`
            : ''
        }`;

  const toggleBtn =
    skill.status === 'conflict'
      ? `<button class="primary" data-action="resolveConflict" data-keep="active">Resolve Conflict</button>`
      : `<button class="primary" data-action="toggleSkill">${skill.status === 'enabled' ? 'Disable' : 'Enable'}</button>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${escapeHtml(nonce)}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(skill.name)}</title>
  <style>${SHARED_STYLES}</style>
</head>
<body>
  <header class="header">
    <div>
      <h1>${escapeHtml(skill.name)}</h1>
      <div class="meta">
        ${
          skill.namespace !== null
            ? `<button class="pill pill-link" data-action="openNamespaceGuide" data-namespace="${escapeHtml(skill.namespace)}">${escapeHtml(nsLabel)} ↗</button>`
            : `<span class="pill">${escapeHtml(nsLabel)}</span>`
        }
        <span class="pill">${escapeHtml(skill.scopeLabel)}</span>
        <span class="pill ${skill.status === 'conflict' ? 'pill-danger' : skill.status === 'enabled' ? 'pill-ok' : ''}">${escapeHtml(skill.status)}</span>
        <span class="pill">${escapeHtml(skill.invocationMode)}</span>
        ${skill.isSymlink ? '<span class="pill pill-warn">symlink</span>' : ''}
        ${skill.sets.map((s) => `<span class="pill">#${escapeHtml(s)}</span>`).join('')}
      </div>
    </div>
    <div class="actions">
      ${toggleBtn}
      <button data-action="manageSets">Manage Sets</button>
      <button data-action="assignNamespace">Assign Namespace</button>
      <button data-action="openRawSkillFile">Open File</button>
      <button class="danger" data-action="deleteSkill">Delete</button>
    </div>
  </header>

  ${conflictBanner}
  ${shadowedBanner}
  ${shadowingBanner}
  ${explanationBanner}

  <nav class="tabs" role="tablist">
    <button class="tab-btn ${defaultToRaw ? '' : 'active'}" data-tab="explanation">Explanation</button>
    <button class="tab-btn ${defaultToRaw ? 'active' : ''}" data-tab="raw">Raw SKILL.md</button>
  </nav>

  <section id="panel-explanation" class="tab-panel ${defaultToRaw ? 'hidden' : ''}">
    ${explanationSection}
  </section>

  <section id="panel-raw" class="tab-panel ${defaultToRaw ? '' : 'hidden'}">
    <pre class="raw-md">${escapeHtml(rawMarkdown)}</pre>
  </section>

  <script nonce="${escapeHtml(nonce)}">
    const vscode = acquireVsCodeApi();
    document.addEventListener('click', (event) => {
      const target = event.target.closest('button');
      if (!target) return;
      const tab = target.getAttribute('data-tab');
      if (tab) {
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === target));
        document.getElementById('panel-explanation').classList.toggle('hidden', tab !== 'explanation');
        document.getElementById('panel-raw').classList.toggle('hidden', tab !== 'raw');
        return;
      }
      const copyText = target.getAttribute('data-copy');
      if (copyText !== null) {
        vscode.postMessage({ type: 'copyText', text: copyText });
        const orig = target.textContent;
        target.textContent = 'Copied';
        setTimeout(() => { target.textContent = orig; }, 1200);
        return;
      }
      const action = target.getAttribute('data-action');
      if (!action) return;
      vscode.postMessage({
        type: action,
        keep: target.getAttribute('data-keep') || undefined,
        namespace: target.getAttribute('data-namespace') || undefined,
        scopeId: target.getAttribute('data-scope-id') || undefined,
        skillName: target.getAttribute('data-skill-name') || undefined,
      });
    });
  </script>
</body>
</html>`;
}

export function renderNamespaceGuideHtml(ctx: NamespaceGuideRenderContext): string {
  const { guideResult, graphResult, allSkills, invocationFilter, nonce } = ctx;
  const { namespace, guide, skills } = guideResult;
  const heading = guide?.authorDisplayName ?? graphResult?.graph?.authorDisplayName ?? namespace;
  const setupCmd = `/skillbase-setup ${namespace}`;
  const effectiveGraphResult: NamespaceGraphResult = graphResult ?? {
    namespace,
    status: 'missing',
    sourceHash: '',
    graphsPath: '',
    graph: null,
    skills,
  };
  const hasGraph = effectiveGraphResult.graph !== null;
  const defaultSegment = resolveDefaultNamespaceSegment(effectiveGraphResult);

  const skillsByName = new Map<string, Skill>();
  for (const s of allSkills) {
    if (!skillsByName.has(s.name) || s.scopeKind === 'workspace') {
      skillsByName.set(s.name, s);
    }
  }

  const missingCount = skills.filter((s) => s.explanationStatus === 'missing').length;
  const staleCount = skills.filter((s) => s.explanationStatus === 'stale').length;
  const enabledCount = skills.filter((s) => s.status === 'enabled').length;

  const taskGroups = [
    ...new Set(skills.map((s) => s.explanation?.taskGroup ?? 'Uncategorized')),
  ].sort((a, b) => {
    if (a === 'Uncategorized') return 1;
    if (b === 'Uncategorized') return -1;
    return a.localeCompare(b);
  });

  const noGraphBanner = !hasGraph
    ? `<div class="banner banner-warn" style="margin-top:0;">
        <span>No Skill Graph stored for <code>${escapeHtml(namespace)}</code> yet. Run <code>${escapeHtml(setupCmd)}</code> in your harness to unlock <strong>Learn</strong> walkthroughs and the interactive <strong>Graph</strong>.</span>
        <button class="primary" data-copy="${escapeHtml(setupCmd)}">Copy Command</button>
      </div>`
    : '';

  const guideBanner =
    hasGraph && (guide === null || missingCount > 0 || staleCount > 0)
      ? `<div class="banner banner-warn" style="margin-top:0;">
          <span>${guide === null ? 'No Namespace Guide metadata stored yet.' : `${missingCount} missing, ${staleCount} stale explanations.`} Run <code>${escapeHtml(setupCmd)}</code> to update.</span>
          <button data-copy="${escapeHtml(setupCmd)}">Copy Command</button>
        </div>`
      : '';

  const workflowSection =
    guide !== null && guide.suggestedWorkflow.length > 0
      ? `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:16px;">
          <h2 style="margin:0;">Suggested Workflow</h2>
          <div class="legend">
            <span><span class="status-dot dot-enabled"></span> Enabled</span>
            <span><span class="status-dot dot-disabled"></span> Disabled</span>
            <span><span class="status-dot dot-conflict"></span> Conflict</span>
          </div>
        </div>
        <ol class="workflow-list">
          ${guide.suggestedWorkflow
            .map((step) => `<li class="workflow-item">${linkifyWorkflowStep(step, skillsByName)}</li>`)
            .join('')}
        </ol>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${escapeHtml(nonce)}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
  <style>${SHARED_STYLES}${SKILL_GRAPH_STYLES}${LEARN_FLOW_STYLES}</style>
</head>
<body class="ns-guide-body">
  <header class="ns-header">
    <div class="ns-title-group">
      <span class="ns-title" title="${escapeHtml(heading)}">${escapeHtml(heading)}</span>
      <span class="ns-meta">${enabledCount}/${skills.length} active</span>
      ${invocationFilter !== 'all' ? `<span class="pill pill-warn">Filter: ${escapeHtml(invocationFilter)}</span>` : ''}
    </div>

    <nav class="seg-control" role="tablist" aria-label="Namespace View">
      <button class="seg-btn ${defaultSegment === 'learn' ? 'active' : ''}" role="tab" aria-selected="${defaultSegment === 'learn' ? 'true' : 'false'}" data-ns-seg="learn">Learn</button>
      <button class="seg-btn ${defaultSegment === 'graph' ? 'active' : ''}" role="tab" aria-selected="${defaultSegment === 'graph' ? 'true' : 'false'}" data-ns-seg="graph">Graph</button>
      <button class="seg-btn ${defaultSegment === 'skills' ? 'active' : ''}" role="tab" aria-selected="${defaultSegment === 'skills' ? 'true' : 'false'}" data-ns-seg="skills">Skills</button>
    </nav>

    <div class="ns-actions">
      <button class="btn primary" data-action="enableNamespace" data-namespace="${escapeHtml(namespace)}">Enable All</button>
      <button class="btn" data-action="disableNamespace" data-namespace="${escapeHtml(namespace)}">Disable All</button>
    </div>
  </header>

  <main class="ns-stage">
    <section id="ns-panel-learn" class="ns-panel ${defaultSegment === 'learn' ? '' : 'hidden'}" role="tabpanel">
      ${renderLearnFlowSection(effectiveGraphResult)}
    </section>

    <section id="ns-panel-graph" class="ns-panel ${defaultSegment === 'graph' ? '' : 'hidden'}" role="tabpanel">
      <div class="ns-panel-scroll">
        ${renderSkillGraphSection(effectiveGraphResult)}
      </div>
    </section>

    <section id="ns-panel-skills" class="ns-panel ${defaultSegment === 'skills' ? '' : 'hidden'}" role="tabpanel">
      <div class="ns-panel-scroll">
        ${noGraphBanner}
        ${guideBanner}
        ${workflowSection}

        <h2>Skills by Task Group</h2>
        <div class="filter-pills">
          <button class="filter-pill active" data-group="ALL">All (${skills.length})</button>
          ${taskGroups
            .map((g) => {
              const count = skills.filter((s) => (s.explanation?.taskGroup ?? 'Uncategorized') === g).length;
              return `<button class="filter-pill" data-group="${escapeHtml(g)}">${escapeHtml(g)} (${count})</button>`;
            })
            .join('')}
        </div>

        <table>
          <thead>
            <tr><th>Skill</th><th>Task Group</th><th>Status</th><th>Explanation</th></tr>
          </thead>
          <tbody>
            ${skills
              .map((skill) => {
                const group = skill.explanation?.taskGroup ?? 'Uncategorized';
                const summary = skill.explanation?.summary ?? skill.description ?? 'No explanation yet.';
                return `<tr class="skill-row" data-skill-group="${escapeHtml(group)}">
                  <td><button class="workflow-chip" data-action="openSkillInspector" data-scope-id="${escapeHtml(skill.scopeId)}" data-skill-name="${escapeHtml(skill.name)}">${escapeHtml(skill.name)}</button></td>
                  <td>${escapeHtml(group)}</td>
                  <td><span class="pill ${skill.status === 'conflict' ? 'pill-danger' : skill.status === 'enabled' ? 'pill-ok' : ''}">${escapeHtml(skill.status)}</span></td>
                  <td>${escapeHtml(summary)}</td>
                </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  </main>

  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const vscode = globalThis.__skillbaseVsCodeApi || (globalThis.__skillbaseVsCodeApi = acquireVsCodeApi());
      const currentNamespace = ${JSON.stringify(namespace)};
      const defaultSeg = ${JSON.stringify(defaultSegment)};

      function applySegment(seg, persist) {
        if (seg !== 'learn' && seg !== 'graph' && seg !== 'skills') return;
        document.querySelectorAll('[data-ns-seg]').forEach((b) => {
          const isActive = b.getAttribute('data-ns-seg') === seg;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        const panels = {
          learn: document.getElementById('ns-panel-learn'),
          graph: document.getElementById('ns-panel-graph'),
          skills: document.getElementById('ns-panel-skills'),
        };
        if (panels.learn) panels.learn.classList.toggle('hidden', seg !== 'learn');
        if (panels.graph) panels.graph.classList.toggle('hidden', seg !== 'graph');
        if (panels.skills) panels.skills.classList.toggle('hidden', seg !== 'skills');

        if (persist && typeof vscode.setState === 'function') {
          const prev = (typeof vscode.getState === 'function' && vscode.getState()) || {};
          vscode.setState(Object.assign({}, prev, { namespace: currentNamespace, segment: seg }));
        }
        globalThis.dispatchEvent(new CustomEvent('skillbase:segment-changed', { detail: { segment: seg } }));
        if (seg === 'graph') {
          globalThis.dispatchEvent(new Event('skillbase:graph-tab-shown'));
        } else if (seg === 'learn') {
          globalThis.dispatchEvent(new Event('skillbase:learn-tab-shown'));
        }
      }

      const saved = typeof vscode.getState === 'function' ? vscode.getState() : null;
      const restoredSeg =
        saved &&
        typeof saved === 'object' &&
        (!saved.namespace || saved.namespace === currentNamespace) &&
        (saved.segment === 'learn' || saved.segment === 'graph' || saved.segment === 'skills')
          ? saved.segment
          : defaultSeg;
      if (restoredSeg !== defaultSeg) {
        applySegment(restoredSeg, false);
      } else if (typeof vscode.setState === 'function') {
        const prev = saved && typeof saved === 'object' ? saved : {};
        vscode.setState(Object.assign({}, prev, { namespace: currentNamespace, segment: defaultSeg }));
      }

      document.addEventListener('click', (event) => {
        const target = event.target.closest('button');
        if (!target) return;
        const nsSeg = target.getAttribute('data-ns-seg');
        if (nsSeg) {
          applySegment(nsSeg, true);
          return;
        }
        const group = target.getAttribute('data-group');
        if (group !== null) {
          document.querySelectorAll('.filter-pill').forEach((b) => b.classList.toggle('active', b === target));
          document.querySelectorAll('.skill-row').forEach((row) => {
            row.classList.toggle('hidden', group !== 'ALL' && row.getAttribute('data-skill-group') !== group);
          });
          return;
        }
        const copyText = target.getAttribute('data-copy');
        if (copyText !== null) {
          vscode.postMessage({ type: 'copyText', text: copyText });
          const orig = target.textContent;
          target.textContent = 'Copied';
          globalThis.setTimeout(() => { target.textContent = orig; }, 1200);
          return;
        }
        const action = target.getAttribute('data-action');
        if (!action) return;
        vscode.postMessage({
          type: action,
          namespace: target.getAttribute('data-namespace') || undefined,
          scopeId: target.getAttribute('data-scope-id') || undefined,
          skillName: target.getAttribute('data-skill-name') || undefined,
        });
      });
    })();
  </script>
  ${renderLearnFlowScript(effectiveGraphResult, nonce)}
  ${renderSkillGraphScript(effectiveGraphResult, nonce)}
</body>
</html>`;
}
