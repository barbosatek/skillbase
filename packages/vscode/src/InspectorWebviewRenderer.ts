import type {
  InvocationFilter,
  InvocationMode,
  NamespaceGraphResult,
  NamespaceGuideResult,
  Skill,
  WorkspaceDocPresence,
  WorkspaceDocReference,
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
import {
  renderSkillsDirectoryScript,
  renderSkillsDirectorySection,
  SKILLS_DIRECTORY_STYLES,
} from './SkillsDirectoryWebviewRenderer.js';
import {
  escapeHtml,
  formatArrows,
  formatInlineCode,
  serializeSafeInlineJson,
} from './WebviewHtmlUtils.js';

export { escapeHtml } from './WebviewHtmlUtils.js';

export interface SkillInspectorRenderContext {
  readonly skill: Skill;
  readonly rawMarkdown: string;
  readonly shadowsLowerScopes: readonly Skill[];
  readonly role?: string | null;
  readonly workspaceDocPresence?: Readonly<Record<string, WorkspaceDocPresence>>;
  readonly nonce: string;
}

export interface NamespaceGuideRenderContext {
  readonly guideResult: NamespaceGuideResult;
  readonly graphResult?: NamespaceGraphResult;
  readonly allSkills: readonly Skill[];
  readonly invocationFilter: InvocationFilter;
  readonly workspaceDocPresence?: Readonly<Record<string, WorkspaceDocPresence>>;
  readonly nonce: string;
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

function formatExamplePromptHtml(example: string): string {
  const spaceIdx = example.indexOf(' ');
  if (spaceIdx === -1) {
    return `<span class="lw-prompt-slash">${escapeHtml(example)}</span>`;
  }
  return `<span class="lw-prompt-slash">${escapeHtml(example.slice(0, spaceIdx))}</span>${escapeHtml(example.slice(spaceIdx))}`;
}

function formatCapitalized(value: string): string {
  return value.length === 0 ? '' : value.charAt(0).toUpperCase() + value.slice(1);
}

function formatTriggerLabel(mode: InvocationMode): string {
  if (mode === 'user-only') {
    return 'You invoke';
  }
  if (mode === 'model-only') {
    return 'Model-only';
  }
  if (mode === 'none') {
    return 'None';
  }
  return 'You or model';
}

function renderDocPillHtml(
  pattern: string,
  kind: 'reads' | 'writes',
  presence: WorkspaceDocPresence | undefined,
): string {
  const present = Boolean(presence?.exists);
  const count = presence?.matches.length ?? 0;
  const isGlob = pattern.includes('*');
  const title = present
    ? isGlob
      ? `Open one of ${count} matching files in workspace`
      : `Open ${pattern} in VS Code`
    : `${pattern} is not in this workspace yet`;

  return `<button type="button" class="md-doc-pill ${kind}${present ? '' : ' missing'}" data-open-md-doc="${escapeHtml(pattern)}" data-doc-present="${present ? 'true' : 'false'}" title="${escapeHtml(title)}"><span class="md-doc-dot ${present ? 'present' : 'missing'}" aria-hidden="true"></span><span>${escapeHtml(pattern)}</span>${present && isGlob && count > 0 ? `<span class="md-doc-count">${count}</span>` : ''}${!present ? '<span class="md-doc-missing-tag">not in repo</span>' : ''}</button>`;
}

function renderMarkdownDocsSectionHtml(
  docsRead: readonly WorkspaceDocReference[],
  docsWritten: readonly WorkspaceDocReference[],
  presenceMap: Readonly<Record<string, WorkspaceDocPresence>>,
): string {
  if (docsRead.length === 0 && docsWritten.length === 0) {
    return '';
  }

  const groups: string[] = [];
  if (docsRead.length > 0) {
    groups.push(
      `<div class="md-ins-doc-group">
        <div class="md-docs-dir reads"><span class="md-docs-dir-glyph" aria-hidden="true">↓</span><span>Reads</span></div>
        <div class="md-ins-doc-list">
          ${docsRead
            .map(
              (doc) => `<div class="md-ins-doc-row">
                ${renderDocPillHtml(doc.path, 'reads', presenceMap[doc.path])}
                <span class="md-ins-doc-purpose">${formatInlineCode(doc.purpose)}</span>
              </div>`,
            )
            .join('')}
        </div>
      </div>`,
    );
  }
  if (docsWritten.length > 0) {
    groups.push(
      `<div class="md-ins-doc-group">
        <div class="md-docs-dir writes"><span class="md-docs-dir-glyph" aria-hidden="true">✎</span><span>Writes</span></div>
        <div class="md-ins-doc-list">
          ${docsWritten
            .map(
              (doc) => `<div class="md-ins-doc-row">
                ${renderDocPillHtml(doc.path, 'writes', presenceMap[doc.path])}
                <span class="md-ins-doc-purpose">${formatInlineCode(doc.purpose)}</span>
              </div>`,
            )
            .join('')}
        </div>
      </div>`,
    );
  }

  return `<div class="ins-section md-docs-inspector-wrap">
    <div class="md-docs-inspector-head">
      <h2 class="md-docs-inspector-title">Markdown Docs</h2>
      <span class="md-docs-inspector-hint">User-visible workspace .md files</span>
    </div>
    <div class="md-ins-doc-groups">${groups.join('')}</div>
  </div>`;
}

const SHARED_STYLES = `
:root { color-scheme: light dark; }
* { box-sizing: border-box; }
body {
  margin: 0;
  padding: 22px 26px 44px;
  font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  font-size: var(--vscode-font-size, 13px);
  color: var(--lw-ink, var(--vscode-editor-foreground, #cccccc));
  background: var(--lw-bg, var(--vscode-editor-background, #1e1e1e));
  line-height: 1.55;
}
.meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.pill {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-weight: 550;
  background: var(--lw-surface-muted, var(--vscode-badge-background, #3a3d41));
  color: var(--lw-ink-secondary, var(--vscode-badge-foreground, #ffffff));
  border: 1px solid var(--lw-border, transparent);
}
.pill-link {
  cursor: pointer;
  color: var(--lw-accent, #52a9ff);
  border-color: var(--lw-accent-ring, rgba(82, 169, 255, 0.42));
  background: var(--lw-accent-soft, rgba(82, 169, 255, 0.18));
}
.pill-link:hover { filter: brightness(1.1); }
.pill-warn {
  background: var(--lw-helper-soft, rgba(245, 185, 81, 0.15));
  border-color: var(--lw-helper-border, rgba(245, 185, 81, 0.45));
  color: var(--lw-helper, var(--vscode-editorWarning-foreground, #cca700));
}
.pill-danger {
  background: var(--sk-err-tint, rgba(241, 76, 76, 0.14));
  border-color: var(--sk-err-border, var(--vscode-errorForeground, #f14c4c));
  color: var(--sk-err, var(--vscode-errorForeground, #f14c4c));
}
.pill-ok {
  background: var(--sk-ok-tint, rgba(78, 201, 176, 0.14));
  border-color: var(--sk-ok-border, rgba(78, 201, 176, 0.34));
  color: var(--sk-ok, #4ec9b0);
}
.actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
button {
  font-family: inherit; font-size: 12px; font-weight: 550; padding: 5px 10px; border-radius: 7px; cursor: pointer;
  border: 1px solid var(--lw-border, var(--vscode-button-border, transparent));
  background: var(--lw-control-btn-bg, var(--vscode-button-secondaryBackground, #3a3d41));
  color: var(--lw-ink, var(--vscode-button-secondaryForeground, #ffffff));
  transition: background 0.14s ease, border-color 0.14s ease;
}
button:hover {
  border-color: var(--lw-border-strong, var(--vscode-panel-border, #45494e));
  background: var(--lw-surface-muted, var(--vscode-button-secondaryHoverBackground, #45494e));
}
button.primary {
  background: var(--lw-accent, var(--vscode-button-background, #0e639c));
  border-color: transparent;
  color: #ffffff;
}
button.primary:hover {
  background: var(--lw-accent-hover, var(--vscode-button-hoverBackground, #1177bb));
  color: #ffffff;
}
button.danger {
  background: var(--sk-err-tint, rgba(241, 76, 76, 0.14));
  border-color: var(--sk-err-border, var(--vscode-errorForeground, #f14c4c));
  color: var(--sk-err, var(--vscode-errorForeground, #f14c4c));
}
button.danger:hover {
  background: rgba(241, 76, 76, 0.24);
}
.banner {
  padding: 11px 14px; border-radius: 12px;
  border: 1px solid var(--lw-border, var(--vscode-panel-border, #3c3c3c));
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
  font-size: 12.5px;
}
.banner-conflict {
  border-color: var(--sk-err, var(--vscode-errorForeground, #f14c4c));
  background: var(--sk-err-tint, rgba(241, 76, 76, 0.14));
}
.banner-warn {
  border-color: var(--lw-helper-border, var(--vscode-editorWarning-foreground, #cca700));
  background: var(--lw-helper-soft, rgba(245, 185, 81, 0.15));
}
.banner-info {
  border-color: var(--lw-accent-ring, var(--vscode-textLink-foreground, #3794ff));
  background: var(--lw-accent-soft, rgba(82, 169, 255, 0.18));
}
.code-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 12px; border-radius: 10px;
  background: var(--lw-surface-muted, var(--vscode-textCodeBlock-background, #252526));
  border: 1px solid var(--lw-border, transparent);
  font-family: var(--lw-font-mono, var(--vscode-editor-font-family, monospace)); font-size: 12px;
}
.status-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
.dot-enabled { background: var(--sk-ok, #4ec9b0); }
.dot-disabled { background: var(--lw-ink-muted, #858585); }
.dot-conflict { background: var(--sk-err, #f14c4c); }
`;

const SKILL_INSPECTOR_STYLES = `
body.ins-body {
  background: var(--lw-bg);
  color: var(--lw-ink);
  font-family: var(--lw-font-ui);
}
.ins-shell {
  max-width: 820px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.ins-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--lw-border);
}
.ins-header h1 {
  margin: 0 0 6px;
  font-size: 21px;
  font-family: var(--lw-font-mono);
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--lw-ink);
  line-height: 1.2;
}
.ins-role {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--lw-ink-secondary);
  font-weight: 500;
}
.ins-kv-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin: 8px 0 4px;
  padding: 2px 0;
  font-size: 12px;
}
.ins-kv-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ins-kv-label {
  font-size: 11px;
  font-weight: 500;
  color: var(--lw-ink-muted);
}
.ins-kv-val {
  font-weight: 600;
  color: var(--lw-ink);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.ins-kv-link {
  background: transparent;
  border: none;
  padding: 0;
  font: inherit;
  font-weight: 600;
  color: var(--lw-accent, var(--vscode-textLink-foreground, #52a9ff));
  cursor: pointer;
}
.ins-kv-link:hover {
  background: transparent;
  border-color: transparent;
  text-decoration: underline;
}
.ins-state-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
  flex: 0 0 7px;
}
.ins-state-dot.enabled { background: var(--sk-ok, var(--vscode-testing-iconPassed, #4ec9b0)); }
.ins-state-dot.disabled { background: var(--lw-ink-muted, var(--vscode-descriptionForeground, #8b949e)); }
.ins-state-dot.conflict { background: var(--sk-err, var(--vscode-errorForeground, #f14c4c)); }
.md-inline-code {
  font-family: var(--lw-font-mono);
  font-size: 0.9em;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--lw-ink);
}
body.vscode-light .md-inline-code {
  background: rgba(15, 23, 42, 0.06);
  color: #1f2328;
}
body.vscode-high-contrast .md-inline-code,
body.vscode-high-contrast-light .md-inline-code {
  background: transparent;
  border: 1px solid var(--lw-border);
}
.seg-control .tab-btn {
  padding: 4px 12px;
  border-radius: 6px;
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 550;
  color: var(--lw-ink-secondary);
  cursor: pointer;
  transition: background 0.16s var(--lw-ease), color 0.16s var(--lw-ease);
}
.seg-control .tab-btn:hover {
  color: var(--lw-ink);
  background: transparent;
}
.seg-control .tab-btn.active {
  background: var(--lw-control-btn-bg);
  color: var(--lw-ink);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
}
.tab-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.tab-panel.hidden { display: none; }
#panel-explanation {
  gap: 20px;
}
.ins-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
#panel-explanation > .ins-section + .ins-section {
  border-top: 1px solid var(--lw-border);
  padding-top: 18px;
}
.ins-section h2 {
  margin: 0 0 6px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.055em;
  text-transform: uppercase;
  color: var(--lw-ink-muted);
}
.ins-section .summary {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.56;
  color: var(--lw-ink);
}
.ins-section ul, .ins-section ol {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 1.52;
  color: var(--lw-ink-secondary);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.md-docs-inspector-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.md-docs-inspector-head .md-docs-inspector-title {
  margin: 0;
}
.md-docs-inspector-hint {
  font-size: 11px;
  color: var(--lw-ink-muted);
}
.md-ins-doc-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.md-ins-doc-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.md-docs-dir {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.055em;
  text-transform: uppercase;
  color: var(--lw-ink-muted);
}
.md-docs-dir-glyph {
  font-size: 11px;
  line-height: 1;
}
.md-docs-dir.writes .md-docs-dir-glyph {
  color: var(--lw-accent, var(--vscode-textLink-foreground, #52a9ff));
}
.md-ins-doc-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.md-ins-doc-row {
  display: grid;
  grid-template-columns: minmax(170px, 240px) 1fr;
  align-items: baseline;
  gap: 12px;
}
@media (max-width: 560px) {
  .md-ins-doc-row {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
.md-ins-doc-row .md-doc-pill {
  justify-self: start;
}
.md-doc-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 6px;
  font-family: var(--lw-font-mono);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.35;
  border: 1px solid var(--lw-border);
  background: var(--lw-surface);
  color: var(--lw-ink);
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, transform 140ms ease;
}
.md-doc-pill:hover {
  border-color: var(--lw-accent, var(--vscode-textLink-foreground, #52a9ff));
  background: var(--lw-surface-muted);
  transform: translateY(-0.5px);
}
.md-doc-pill.writes {
  border-color: var(--lw-accent-ring, rgba(82, 169, 255, 0.42));
  background: rgba(55, 148, 255, 0.08);
}
body.vscode-light .md-doc-pill.writes {
  border-color: rgba(0, 102, 184, 0.32);
  background: rgba(0, 102, 184, 0.06);
}
.md-doc-pill.missing {
  border-style: dashed;
  opacity: 0.78;
  background: transparent;
}
.md-doc-pill.missing:hover {
  opacity: 0.96;
  transform: none;
}
body.vscode-high-contrast .md-doc-pill,
body.vscode-high-contrast-light .md-doc-pill {
  border-color: var(--lw-border);
  background: transparent;
  color: var(--lw-ink);
}
body.vscode-high-contrast .md-doc-pill.missing,
body.vscode-high-contrast-light .md-doc-pill.missing {
  opacity: 1;
}
.md-doc-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: 0 0 6px;
}
.md-doc-dot.present {
  background: var(--sk-ok, var(--vscode-testing-iconPassed, #4ec9b0));
}
.md-doc-dot.missing {
  background: transparent;
  border: 1.25px solid var(--lw-ink-muted);
}
.md-doc-count {
  font-family: var(--lw-font-ui);
  font-size: 10px;
  font-weight: 600;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  color: var(--lw-ink-secondary);
}
body.vscode-light .md-doc-count {
  background: rgba(15, 23, 42, 0.08);
  color: #374151;
}
body.vscode-high-contrast .md-doc-count,
body.vscode-high-contrast-light .md-doc-count {
  background: transparent;
  border: 1px solid var(--lw-border);
  color: var(--lw-ink);
}
.md-doc-missing-tag {
  font-family: var(--lw-font-ui);
  font-size: 10px;
  color: var(--lw-ink-muted);
}
.md-ins-doc-purpose {
  font-family: var(--lw-font-ui);
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--lw-ink-secondary);
}
body.vscode-light .md-ins-doc-purpose {
  color: #4b5563;
}
body.vscode-high-contrast .md-ins-doc-purpose,
body.vscode-high-contrast-light .md-ins-doc-purpose {
  color: var(--lw-ink);
}
.ins-body .lw-example-box {
  border: none;
  border-left: 2.5px solid var(--lw-accent);
  border-radius: 0 6px 6px 0;
  background: rgba(55, 148, 255, 0.06);
  padding: 8px 12px;
}
body.vscode-light .ins-body .lw-example-box {
  background: rgba(0, 102, 184, 0.05);
}
.ins-example-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.ins-example-row .lw-example-code {
  flex: 1;
  min-width: 0;
}
pre.raw-md {
  margin: 0;
  padding: 14px 16px;
  border-radius: 14px;
  overflow-x: auto;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  box-shadow: var(--lw-shadow-sm);
  font-family: var(--lw-font-mono);
  font-size: 12px;
  line-height: 1.55;
  color: var(--lw-ink);
  white-space: pre-wrap;
}
`;

export function renderSkillInspectorHtml(ctx: SkillInspectorRenderContext): string {
  const { skill, rawMarkdown, shadowsLowerScopes, role, workspaceDocPresence = {}, nonce } = ctx;
  const defaultToRaw = skill.explanation === null;
  const explainCmd = `/skillbase-setup ${skill.name}`;
  const stateKey = `${skill.scopeId}:${skill.name}`;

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

  const kvItems: string[] = [
    skill.namespace !== null
      ? `<span class="ins-kv-item"><span class="ins-kv-label">Namespace:</span><button type="button" class="ins-kv-link" data-action="openNamespaceGuide" data-namespace="${escapeHtml(skill.namespace)}">${escapeHtml(skill.namespace)} ↗</button></span>`
      : `<span class="ins-kv-item"><span class="ins-kv-label">Namespace:</span><span class="ins-kv-val">Unassigned</span></span>`,
    `<span class="ins-kv-item"><span class="ins-kv-label">Scope:</span><span class="ins-kv-val">${escapeHtml(formatCapitalized(skill.scopeLabel))}</span></span>`,
    `<span class="ins-kv-item"><span class="ins-kv-label">State:</span><span class="ins-kv-val"><span class="ins-state-dot ${escapeHtml(skill.status)}" aria-hidden="true"></span>${escapeHtml(formatCapitalized(skill.status))}</span></span>`,
    `<span class="ins-kv-item"><span class="ins-kv-label">Trigger:</span><span class="ins-kv-val">${escapeHtml(formatTriggerLabel(skill.invocationMode))}</span></span>`,
  ];
  if (exp?.taskGroup !== null && exp?.taskGroup !== undefined && exp.taskGroup.trim().length > 0) {
    kvItems.push(
      `<span class="ins-kv-item"><span class="ins-kv-label">Group:</span><span class="ins-kv-val">${escapeHtml(exp.taskGroup)}</span></span>`,
    );
  }
  if (skill.sets.length > 0) {
    kvItems.push(
      `<span class="ins-kv-item"><span class="ins-kv-label">Sets:</span><span class="ins-kv-val">${escapeHtml(skill.sets.join(', '))}</span></span>`,
    );
  }
  if (skill.isSymlink) {
    kvItems.push(
      `<span class="ins-kv-item"><span class="ins-kv-label">Symlink:</span><span class="ins-kv-val">Yes</span></span>`,
    );
  }

  const markdownDocsSection =
    exp === null
      ? ''
      : renderMarkdownDocsSectionHtml(exp.docsRead, exp.docsWritten, workspaceDocPresence);

  const explanationSection =
    exp === null
      ? `<div class="ins-section">
          <p class="summary">${formatInlineCode(skill.description ?? 'No explanation stored yet. Switch to Raw SKILL.md to inspect the skill instructions directly.')}</p>
        </div>`
      : `<div class="ins-section">
          <p class="summary">${formatInlineCode(exp.summary)}</p>
          ${
            exp.whenToUse.length > 0
              ? `<div><h2>${skill.invocationMode === 'model-only' ? 'When the Agent Triggers This' : 'When to Use'}</h2><ul>${exp.whenToUse.map((item) => `<li>${formatInlineCode(item)}</li>`).join('')}</ul></div>`
              : ''
          }
          ${
            exp.howItWorks.length > 0
              ? `<div><h2>How It Works</h2><ol>${exp.howItWorks.map((step) => `<li>${formatInlineCode(step)}</li>`).join('')}</ol></div>`
              : ''
          }
        </div>
        ${markdownDocsSection}
        ${
          exp.platformLimits.length > 0 || exp.differences.length > 0
            ? `<div class="ins-section">
                ${
                  exp.platformLimits.length > 0
                    ? `<div><h2>Platform Limits</h2><ul>${exp.platformLimits.map((l) => `<li>${formatInlineCode(l)}</li>`).join('')}</ul></div>`
                    : ''
                }
                ${
                  exp.differences.length > 0
                    ? `<div><h2>Differences from Similar Skills</h2><ul>${exp.differences.map((d) => `<li>${formatInlineCode(d)}</li>`).join('')}</ul></div>`
                    : ''
                }
              </div>`
            : ''
        }
        ${
          exp.examples.length > 0
            ? `<div class="ins-section">
                <h2>Examples</h2>
                ${exp.examples
                  .map(
                    (ex) =>
                      `<div class="lw-example-box"><div class="ins-example-row"><p class="lw-example-code">${formatExamplePromptHtml(ex)}</p><button data-copy="${escapeHtml(ex)}">Copy</button></div></div>`,
                  )
                  .join('')}
              </div>`
            : ''
        }`;

  const toggleBtn =
    skill.status === 'conflict'
      ? `<button class="primary" data-action="resolveConflict" data-keep="active">Resolve Conflict</button>`
      : `<button class="primary" data-action="toggleSkill">${skill.status === 'enabled' ? 'Disable' : 'Enable'}</button>`;

  const trimmedRole = role?.trim() ?? '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${escapeHtml(nonce)}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(skill.name)}</title>
  <style>${SHARED_STYLES}${LEARN_FLOW_STYLES}${SKILLS_DIRECTORY_STYLES}${SKILL_INSPECTOR_STYLES}</style>
</head>
<body class="ins-body">
  <div class="ins-shell">
    <header class="ins-header">
      <div>
        <h1>/${escapeHtml(skill.name)}</h1>
        ${trimmedRole.length > 0 ? `<p class="lw-skill-role ins-role">${escapeHtml(formatArrows(trimmedRole))}</p>` : ''}
        <div class="ins-kv-strip">${kvItems.join('')}</div>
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

    <div>
      <nav class="seg-control" role="tablist" aria-label="Skill Inspector View">
        <button class="tab-btn ${defaultToRaw ? '' : 'active'}" data-tab="explanation" role="tab" aria-selected="${defaultToRaw ? 'false' : 'true'}">Explanation</button>
        <button class="tab-btn ${defaultToRaw ? 'active' : ''}" data-tab="raw" role="tab" aria-selected="${defaultToRaw ? 'true' : 'false'}">Raw SKILL.md</button>
      </nav>
    </div>

    <section id="panel-explanation" class="tab-panel ${defaultToRaw ? 'hidden' : ''}" role="tabpanel">
      ${explanationSection}
    </section>

    <section id="panel-raw" class="tab-panel ${defaultToRaw ? '' : 'hidden'}" role="tabpanel">
      <pre class="raw-md">${escapeHtml(rawMarkdown)}</pre>
    </section>
  </div>

  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const vscode = acquireVsCodeApi();
      const stateKey = ${serializeSafeInlineJson(stateKey)};
      const docPresence = ${serializeSafeInlineJson(workspaceDocPresence)};
      const copyResetTimers = new Map();
      const copyOrigLabels = new Map();

      if (typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('pagehide', () => {
          for (const timer of copyResetTimers.values()) {
            globalThis.clearTimeout(timer);
          }
          copyResetTimers.clear();
          copyOrigLabels.clear();
        });
      }

      function applyTab(tab, persist) {
        if (tab !== 'explanation' && tab !== 'raw') return;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          const isActive = b.getAttribute('data-tab') === tab;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        const expPanel = document.getElementById('panel-explanation');
        const rawPanel = document.getElementById('panel-raw');
        if (expPanel) expPanel.classList.toggle('hidden', tab !== 'explanation');
        if (rawPanel) rawPanel.classList.toggle('hidden', tab !== 'raw');
        if (persist && typeof vscode.setState === 'function') {
          vscode.setState({ skillKey: stateKey, tab });
        }
      }

      const saved = typeof vscode.getState === 'function' ? vscode.getState() : null;
      if (saved && typeof saved === 'object' && saved.skillKey === stateKey && (saved.tab === 'explanation' || saved.tab === 'raw')) {
        applyTab(saved.tab, false);
      }

      document.addEventListener('click', (event) => {
        const target = event.target.closest('button');
        if (!target) return;
        const tab = target.getAttribute('data-tab');
        if (tab) {
          applyTab(tab, true);
          return;
        }
        const copyText = target.getAttribute('data-copy');
        if (copyText !== null) {
          vscode.postMessage({ type: 'copyText', text: copyText });
          if (!copyOrigLabels.has(target)) {
            copyOrigLabels.set(target, target.textContent);
          }
          const prevTimer = copyResetTimers.get(target);
          if (prevTimer !== undefined) {
            globalThis.clearTimeout(prevTimer);
          }
          target.textContent = 'Copied';
          const timer = globalThis.setTimeout(() => {
            copyResetTimers.delete(target);
            const orig = copyOrigLabels.get(target);
            copyOrigLabels.delete(target);
            if (orig !== undefined) {
              target.textContent = orig;
            }
          }, 1200);
          copyResetTimers.set(target, timer);
          return;
        }
        const openDocPattern = target.getAttribute('data-open-md-doc');
        if (openDocPattern !== null) {
          const info = docPresence[openDocPattern] || { exists: false, matches: [] };
          vscode.postMessage({
            type: 'openWorkspaceDoc',
            pattern: openDocPattern,
            exists: Boolean(info.exists),
            matches: Array.isArray(info.matches) ? info.matches : [],
          });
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
    })();
  </script>
</body>
</html>`;
}

export function renderNamespaceGuideHtml(ctx: NamespaceGuideRenderContext): string {
  const {
    guideResult,
    graphResult,
    allSkills,
    invocationFilter,
    workspaceDocPresence = {},
    nonce,
  } = ctx;
  const { namespace, guide, skills } = guideResult;
  const heading = guide?.authorDisplayName ?? graphResult?.graph?.authorDisplayName ?? namespace;
  const effectiveGraphResult: NamespaceGraphResult = graphResult ?? {
    namespace,
    status: 'missing',
    sourceHash: '',
    graphsPath: '',
    graph: null,
    skills,
  };
  const defaultSegment = resolveDefaultNamespaceSegment(effectiveGraphResult);
  const enabledCount = skills.filter((s) => s.status === 'enabled').length;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${escapeHtml(nonce)}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(heading)}</title>
  <style>${SHARED_STYLES}${LEARN_FLOW_STYLES}${SKILL_GRAPH_STYLES}${SKILLS_DIRECTORY_STYLES}</style>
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
      ${renderSkillGraphSection(effectiveGraphResult)}
    </section>

    <section id="ns-panel-skills" class="ns-panel ${defaultSegment === 'skills' ? '' : 'hidden'}" role="tabpanel">
      ${renderSkillsDirectorySection({
        guideResult,
        graphResult: effectiveGraphResult,
        allSkills,
        linkifyStep: linkifyWorkflowStep,
      })}
    </section>
  </main>

  <script nonce="${escapeHtml(nonce)}">
    (function () {
      const vscode = globalThis.__skillbaseVsCodeApi || (globalThis.__skillbaseVsCodeApi = acquireVsCodeApi());
      const currentNamespace = ${serializeSafeInlineJson(namespace)};
      const defaultSeg = ${serializeSafeInlineJson(defaultSegment)};
      const docPresence = ${serializeSafeInlineJson(workspaceDocPresence)};
      const copyResetTimers = new Map();
      const copyOrigLabels = new Map();

      if (typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('pagehide', () => {
          for (const timer of copyResetTimers.values()) {
            globalThis.clearTimeout(timer);
          }
          copyResetTimers.clear();
          copyOrigLabels.clear();
        });
      }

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
        const copyText = target.getAttribute('data-copy');
        if (copyText !== null) {
          vscode.postMessage({ type: 'copyText', text: copyText });
          if (!copyOrigLabels.has(target)) {
            copyOrigLabels.set(target, target.textContent);
          }
          const prevTimer = copyResetTimers.get(target);
          if (prevTimer !== undefined) {
            globalThis.clearTimeout(prevTimer);
          }
          target.textContent = 'Copied';
          const timer = globalThis.setTimeout(() => {
            copyResetTimers.delete(target);
            const orig = copyOrigLabels.get(target);
            copyOrigLabels.delete(target);
            if (orig !== undefined) {
              target.textContent = orig;
            }
          }, 1200);
          copyResetTimers.set(target, timer);
          return;
        }
        const openDocPattern = target.getAttribute('data-open-md-doc');
        if (openDocPattern !== null) {
          const info = docPresence[openDocPattern] || { exists: false, matches: [] };
          vscode.postMessage({
            type: 'openWorkspaceDoc',
            pattern: openDocPattern,
            exists: Boolean(info.exists),
            matches: Array.isArray(info.matches) ? info.matches : [],
          });
          return;
        }
        const action = target.getAttribute('data-action');
        if (!action) return;
        event.stopPropagation();
        vscode.postMessage({
          type: action,
          namespace: target.getAttribute('data-namespace') || undefined,
          scopeId: target.getAttribute('data-scope-id') || undefined,
          skillName: target.getAttribute('data-skill-name') || undefined,
        });
      });

      globalThis.addEventListener('message', (event) => {
        const msg = event && event.data;
        if (!msg || typeof msg !== 'object' || msg.type !== 'skillsStatusUpdated') return;
        if (msg.namespace && msg.namespace !== currentNamespace) return;

        const metaEl = document.querySelector('.ns-meta');
        if (metaEl && typeof msg.enabledCount === 'number' && typeof msg.totalCount === 'number') {
          metaEl.textContent = msg.enabledCount + '/' + msg.totalCount + ' active';
        }

        if (Array.isArray(msg.skills)) {
          const statusByKey = new Map();
          for (const item of msg.skills) {
            if (item && typeof item.scopeId === 'string' && typeof item.name === 'string') {
              statusByKey.set(item.scopeId + '::' + item.name, item);
            }
          }
          document.querySelectorAll('.workflow-chip[data-scope-id][data-skill-name]').forEach((chip) => {
            const key = chip.getAttribute('data-scope-id') + '::' + chip.getAttribute('data-skill-name');
            const updated = statusByKey.get(key);
            if (!updated) return;
            const dot = chip.querySelector('.status-dot');
            if (dot) {
              dot.className =
                'status-dot ' +
                (updated.status === 'enabled'
                  ? 'dot-enabled'
                  : updated.status === 'conflict'
                    ? 'dot-conflict'
                    : 'dot-disabled');
            }
            chip.setAttribute('title', 'Inspect ' + updated.name + ' (' + updated.status + ')');
          });
        }
      });
    })();
  </script>
  ${renderLearnFlowScript(effectiveGraphResult, nonce, workspaceDocPresence)}
  ${renderSkillGraphScript(effectiveGraphResult, nonce)}
  ${renderSkillsDirectoryScript(guideResult, effectiveGraphResult, nonce)}
</body>
</html>`;
}
