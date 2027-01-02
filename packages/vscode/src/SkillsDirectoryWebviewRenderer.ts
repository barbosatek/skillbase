import type { NamespaceGraphResult, NamespaceGuideResult, Skill } from '@skillbase/core';
import {
  escapeHtml,
  formatArrows,
  indexSkillsByWorkspacePrecedence,
  serializeSafeInlineJson,
} from './WebviewHtmlUtils.js';

export interface SkillsDirectorySkillItem {
  readonly name: string;
  readonly scopeId: string;
  readonly status: 'enabled' | 'disabled' | 'conflict';
  readonly invocationMode: string;
  readonly taskGroup: string;
  readonly role: string | null;
  readonly isInternal: boolean;
  readonly summary: string;
}

export interface SkillsDirectoryPayload {
  readonly namespace: string;
  readonly defaultWorkflowOpen: boolean;
  readonly skills: readonly SkillsDirectorySkillItem[];
}

export interface SkillsDirectoryRenderInput {
  readonly guideResult: NamespaceGuideResult;
  readonly graphResult?: NamespaceGraphResult;
  readonly allSkills: readonly Skill[];
  readonly linkifyStep: (step: string, skillsByName: ReadonlyMap<string, Skill>) => string;
}

function sortTaskGroups(groups: readonly string[]): string[] {
  return [...groups].sort((a, b) => {
    if (a === 'Uncategorized') return 1;
    if (b === 'Uncategorized') return -1;
    return a.localeCompare(b);
  });
}

export function buildSkillsDirectoryPayload(
  guideResult: NamespaceGuideResult,
  graphResult?: NamespaceGraphResult,
): SkillsDirectoryPayload {
  const graph = graphResult?.graph ?? null;
  const hasJourneys = Boolean(graph && graph.journeys.length > 0);
  const roleBySkill = new Map<string, string>();
  const invokedSet = new Set<string>();

  if (graph !== null) {
    for (const node of graph.nodes) {
      if (node.role.trim().length > 0) {
        roleBySkill.set(node.id, node.role);
      }
    }
    for (const edge of graph.edges) {
      if (edge.kind === 'invokes') {
        invokedSet.add(edge.to);
      }
    }
  }

  const dedupedSkills = new Map<string, Skill>();
  for (const skill of guideResult.skills) {
    const key = `${skill.scopeId}\0${skill.name}`;
    const existing = dedupedSkills.get(key);
    if (existing === undefined || skill.physicalState === 'active') {
      dedupedSkills.set(key, skill);
    }
  }

  const items: SkillsDirectorySkillItem[] = [...dedupedSkills.values()].map((skill) => ({
    name: skill.name,
    scopeId: skill.scopeId,
    status: skill.status,
    invocationMode: skill.invocationMode,
    taskGroup: skill.explanation?.taskGroup ?? 'Uncategorized',
    role: roleBySkill.get(skill.name) ?? null,
    isInternal: skill.invocationMode === 'model-only' || invokedSet.has(skill.name),
    summary: skill.explanation?.summary ?? skill.description ?? 'No explanation yet.',
  }));

  return {
    namespace: guideResult.namespace,
    defaultWorkflowOpen: !hasJourneys,
    skills: items,
  };
}

function renderSkillCardHtml(item: SkillsDirectorySkillItem, showTaskGroup = false): string {
  const statusCls =
    item.status === 'conflict' ? 'conflict' : item.status === 'enabled' ? 'enabled' : '';
  const statusTxt =
    item.status === 'conflict' ? 'Conflict' : item.status === 'enabled' ? 'Enabled' : 'Disabled';
  const statusAction = item.status === 'conflict' ? 'openSkillInspector' : 'toggleSkill';
  const statusTitle =
    item.status === 'conflict'
      ? 'Resolve active/disabled conflict in Skill Inspector'
      : 'Click to toggle enabled/disabled';
  const roleLabel = formatArrows(item.role ?? item.taskGroup);

  return `<div class="sk-card ${item.status === 'disabled' ? 'is-disabled' : ''}" data-open-skill-card="1" data-scope-id="${escapeHtml(item.scopeId)}" data-skill-name="${escapeHtml(item.name)}" role="button" tabindex="0">
    <div class="sk-card-top">
      <span class="sk-card-name">/${escapeHtml(item.name)}</span>
      <button class="sk-status-pill ${statusCls}" data-action="${statusAction}" data-scope-id="${escapeHtml(item.scopeId)}" data-skill-name="${escapeHtml(item.name)}" title="${escapeHtml(statusTitle)}">
        <span class="status-dot ${item.status}"></span>${statusTxt}
      </button>
    </div>
    <div class="sk-card-sub">
      <span>${escapeHtml(roleLabel)}</span>
      ${item.isInternal ? '<span class="sk-inv-tag">Internal helper</span>' : ''}
    </div>
    <p class="sk-card-summary">${escapeHtml(item.summary)}</p>
    <div class="sk-card-foot">
      ${showTaskGroup ? `<span class="sk-card-produces" title="${escapeHtml(item.taskGroup)}">${escapeHtml(item.taskGroup)}</span>` : ''}
      <span class="sk-card-cta">Inspect →</span>
    </div>
  </div>`;
}

export const SKILLS_DIRECTORY_STYLES = `
:root {
  --sk-ok: #4ec9b0;
  --sk-ok-tint: rgba(78, 201, 176, 0.14);
  --sk-ok-border: rgba(78, 201, 176, 0.34);
  --sk-err: var(--vscode-errorForeground, #f14c4c);
  --sk-err-tint: rgba(241, 76, 76, 0.14);
  --sk-err-border: rgba(241, 76, 76, 0.42);
}
body.vscode-light {
  --sk-ok: #0d9488;
  --sk-ok-tint: rgba(13, 148, 136, 0.11);
  --sk-ok-border: rgba(13, 148, 136, 0.34);
  --sk-err: var(--vscode-errorForeground, #d1242f);
  --sk-err-tint: rgba(209, 36, 47, 0.09);
  --sk-err-border: rgba(209, 36, 47, 0.38);
}

.sk-scroll-pane {
  flex: 1;
  overflow-y: auto;
  padding: 22px 26px 44px;
  background: var(--lw-bg);
}
.sk-container {
  max-width: 1040px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sk-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.sk-search-wrap {
  position: relative;
  flex: 1 1 240px;
  max-width: 380px;
}
.sk-search-icon {
  position: absolute;
  left: 11px;
  top: 50%;
  transform: translateY(-50%);
  width: 14px;
  height: 14px;
  color: var(--lw-ink-muted);
  pointer-events: none;
}
.sk-search {
  width: 100%;
  background: var(--lw-surface);
  color: var(--lw-ink);
  border: 1px solid var(--lw-border);
  border-radius: 10px;
  padding: 7px 12px 7px 32px;
  font-size: 12.5px;
  outline: none;
  box-shadow: var(--lw-shadow-sm);
  transition: border-color 150ms ease;
}
.sk-search::placeholder { color: var(--lw-ink-muted); }
.sk-search:focus { border-color: var(--lw-accent); }

.sk-group-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sk-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 550;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  color: var(--lw-ink-secondary);
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
}
.sk-pill-btn:hover {
  border-color: var(--lw-border-strong);
  color: var(--lw-ink);
  background: var(--lw-surface);
}
.sk-pill-btn.active {
  background: var(--lw-accent);
  border-color: transparent;
  color: #ffffff;
}
.sk-pill-cnt {
  font-size: 11px;
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
}

.sk-learn-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--lw-border);
  background: var(--lw-card-bg);
  font-size: 12.5px;
  color: var(--lw-ink-secondary);
}
.sk-learn-link {
  background: transparent;
  border: none;
  padding: 0;
  color: var(--lw-accent);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.sk-learn-link:hover {
  text-decoration: underline;
}
.sk-wf-card {
  border-radius: 14px;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  overflow: hidden;
  box-shadow: var(--lw-shadow-sm);
}
.sk-wf-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 15px;
  border: none;
  border-radius: 0;
  background: transparent;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--lw-ink);
  cursor: pointer;
}
.sk-wf-toggle:hover { background: var(--lw-surface-muted); }
.sk-wf-left {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.sk-wf-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--lw-accent-soft);
  color: var(--lw-accent);
}
.sk-wf-chevron {
  width: 14px;
  height: 14px;
  transition: transform 200ms var(--lw-ease);
  flex: none;
}
.sk-wf-card.is-open .sk-wf-chevron { transform: rotate(180deg); }
.sk-wf-list {
  border-top: 1px solid var(--lw-border);
  padding: 12px 15px 14px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.sk-wf-list[hidden] { display: none; }
.sk-wf-step {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--lw-ink-secondary);
}
.sk-wf-num {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  margin-top: 1px;
  background: var(--lw-accent-soft);
  color: var(--lw-accent);
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.sk-wf-step .workflow-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  margin: 0 2px;
  border-radius: 6px;
  border: 1px solid var(--lw-accent-ring);
  background: var(--lw-accent-soft);
  color: var(--lw-accent);
  font-family: var(--lw-font-mono);
  font-size: 11.5px;
  font-weight: 600;
  vertical-align: baseline;
}
.sk-wf-step .workflow-chip:hover {
  background: var(--lw-accent);
  color: #ffffff;
  border-color: transparent;
}

.sk-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sk-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--lw-border);
}
.sk-section-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--lw-ink-muted);
}
.sk-section-cnt {
  font-size: 11.5px;
  color: var(--lw-ink-muted);
}
.sk-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(296px, 1fr));
  gap: 12px;
}
.sk-card {
  text-align: left;
  padding: 14px 16px;
  border-radius: 14px;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  box-shadow: var(--lw-shadow-sm);
  display: flex;
  flex-direction: column;
  gap: 7px;
  cursor: pointer;
  transition: transform 180ms var(--lw-ease), border-color 150ms ease, box-shadow 180ms var(--lw-ease);
}
.sk-card:hover {
  transform: translateY(-1px);
  border-color: var(--lw-accent-ring);
  box-shadow: var(--lw-shadow-lg);
}
.sk-card.is-disabled { opacity: 0.72; }
.sk-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.sk-card-name {
  font-family: var(--lw-font-mono);
  font-size: 13.5px;
  font-weight: 650;
  color: var(--lw-ink);
  word-break: break-word;
  line-height: 1.3;
}
.sk-status-pill {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--lw-border);
  background: var(--lw-surface-muted);
  color: var(--lw-ink-muted);
  cursor: pointer;
}
.sk-status-pill:hover {
  border-color: var(--lw-border-strong);
  color: var(--lw-ink);
  background: var(--lw-control-btn-bg);
}
.sk-status-pill.enabled {
  background: var(--sk-ok-tint);
  border-color: var(--sk-ok-border);
  color: var(--sk-ok);
}
.sk-status-pill.enabled:hover {
  background: var(--sk-ok-tint);
  border-color: var(--sk-ok);
  color: var(--sk-ok);
}
.sk-status-pill.conflict {
  background: var(--sk-err-tint);
  border-color: var(--sk-err-border);
  color: var(--sk-err);
}
.sk-status-pill.conflict:hover {
  background: var(--sk-err-tint);
  border-color: var(--sk-err);
  color: var(--sk-err);
}
.status-dot.enabled { background: var(--sk-ok); }
.status-dot.disabled { background: var(--lw-ink-muted); }
.status-dot.conflict { background: var(--sk-err); }
.sk-card-sub {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--lw-accent);
  font-weight: 550;
}
.sk-inv-tag {
  font-size: 10px;
  font-weight: 650;
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--lw-helper-soft);
  color: var(--lw-helper);
  border: 1px solid var(--lw-helper-border);
}
.sk-card-summary {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.48;
  color: var(--lw-ink-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.sk-card-foot {
  margin-top: auto;
  padding-top: 6px;
  border-top: 1px solid var(--lw-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
.sk-card-produces {
  color: var(--lw-ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.sk-card-cta {
  margin-left: auto;
  flex: none;
  color: var(--lw-accent);
  font-weight: 600;
  opacity: 0.78;
  transition: opacity 140ms ease;
}
.sk-card:hover .sk-card-cta {
  margin-left: auto; opacity: 1; }
.sk-empty {
  padding: 28px 20px;
  border-radius: 14px;
  background: var(--lw-surface);
  border: 1px solid var(--lw-border);
  text-align: center;
  color: var(--lw-ink-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}
`;

export function renderSkillsDirectorySection(input: SkillsDirectoryRenderInput): string {
  const { guideResult, graphResult, allSkills, linkifyStep } = input;
  const { namespace, guide, skills } = guideResult;
  const setupCmd = `/skillbase-setup ${namespace}`;
  const hasGraph = graphResult?.graph !== null && graphResult?.graph !== undefined;
  const payload = buildSkillsDirectoryPayload(guideResult, graphResult);

  const skillsByName = indexSkillsByWorkspacePrecedence(allSkills);

  const missingCount = skills.filter((s) => s.explanationStatus === 'missing').length;
  const staleCount = skills.filter((s) => s.explanationStatus === 'stale').length;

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

  const groupCounts = new Map<string, number>();
  const byGroup = new Map<string, SkillsDirectorySkillItem[]>();
  for (const item of payload.skills) {
    groupCounts.set(item.taskGroup, (groupCounts.get(item.taskGroup) ?? 0) + 1);
    const list = byGroup.get(item.taskGroup) ?? [];
    list.push(item);
    byGroup.set(item.taskGroup, list);
  }
  const sortedGroups = sortTaskGroups([...groupCounts.keys()]);

  const wfSteps = guide?.suggestedWorkflow ?? [];
  const wfOpen = payload.defaultWorkflowOpen;
  const hasJourneys = (graphResult?.graph?.journeys.length ?? 0) > 0;
  const workflowDisclosure = hasJourneys
    ? `<div class="sk-learn-cta" id="sk-learn-cta">
        <span>Step-by-step walkthroughs are available in the Learn tab.</span>
        <button type="button" class="sk-learn-link" data-switch-seg="learn">Open Learn walkthrough →</button>
      </div>`
    : wfSteps.length > 0
      ? `<div class="sk-wf-card ${wfOpen ? 'is-open' : ''}" id="sk-wf-card">
          <button class="sk-wf-toggle" data-toggle-wf="1" aria-expanded="${wfOpen ? 'true' : 'false'}">
            <span class="sk-wf-left"><span>Suggested Workflow</span><span class="sk-wf-badge">${wfSteps.length} ${wfSteps.length === 1 ? 'step' : 'steps'}</span></span>
            <svg class="sk-wf-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div id="sk-wf-list" class="sk-wf-list"${wfOpen ? '' : ' hidden'}>
            ${wfSteps
              .map(
                (step, index) =>
                  `<div class="sk-wf-step"><span class="sk-wf-num">${index + 1}</span><span>${linkifyStep(step, skillsByName)}</span></div>`,
              )
              .join('')}
          </div>
        </div>`
      : '';

  const initialGridHtml =
    payload.skills.length === 0
      ? `<div class="sk-empty"><span>No skills found in this namespace.</span></div>`
      : sortedGroups
          .map((group) => {
            const list = [...(byGroup.get(group) ?? [])].sort((a, b) =>
              a.name.localeCompare(b.name),
            );
            return `<section class="sk-section">
              <div class="sk-section-head">
                <span class="sk-section-title">${escapeHtml(group)}</span>
                <span class="sk-section-cnt">${list.length} ${list.length === 1 ? 'skill' : 'skills'}</span>
              </div>
              <div class="sk-grid">${list.map((item) => renderSkillCardHtml(item, false)).join('')}</div>
            </section>`;
          })
          .join('');

  return `<div class="sk-scroll-pane"><div class="sk-container" id="skills-dir-root">
    ${noGraphBanner}
    ${guideBanner}

    <div class="sk-filter-bar">
      <div class="sk-search-wrap">
        <svg class="sk-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
        <input id="sk-search" class="sk-search" type="search" placeholder="Filter ${payload.skills.length} skills by name, role, or summary..." />
      </div>
      <div class="sg-seg" role="group" aria-label="Invocation filter">
        <button class="sg-seg-btn active" data-sk-mode="all">All</button>
        <button class="sg-seg-btn" data-sk-mode="user">You invoke</button>
        <button class="sg-seg-btn" data-sk-mode="internal">Internal</button>
      </div>
    </div>

    <div class="sk-group-pills" id="sk-group-pills">
      <button class="sk-pill-btn active" data-tg="ALL">All <span class="sk-pill-cnt">${payload.skills.length}</span></button>
      ${sortedGroups
        .map(
          (g) =>
            `<button class="sk-pill-btn" data-tg="${escapeHtml(g)}">${escapeHtml(g)} <span class="sk-pill-cnt">${groupCounts.get(g) ?? 0}</span></button>`,
        )
        .join('')}
    </div>

    ${workflowDisclosure}

    <div id="skills-grid-body">${initialGridHtml}</div>
  </div></div>`;
}

export function renderSkillsDirectoryScript(
  guideResult: NamespaceGuideResult,
  graphResult: NamespaceGraphResult | undefined,
  nonce: string,
): string {
  const payload = buildSkillsDirectoryPayload(guideResult, graphResult);
  const jsonLiteral = serializeSafeInlineJson(payload);

  return `<script nonce="${escapeHtml(nonce)}">
(function () {
  const data = ${jsonLiteral};
  const root = document.getElementById('skills-dir-root');
  const gridBody = document.getElementById('skills-grid-body');
  if (!root || !gridBody) return;

  const vscodeApi = globalThis.__skillbaseVsCodeApi || (typeof acquireVsCodeApi === 'function' ? (globalThis.__skillbaseVsCodeApi = acquireVsCodeApi()) : null);
  const savedRaw = vscodeApi && typeof vscodeApi.getState === 'function' ? vscodeApi.getState() : null;
  const saved = savedRaw && typeof savedRaw === 'object' && (!savedRaw.namespace || savedRaw.namespace === data.namespace) ? savedRaw : null;

  const state = {
    skillsSearch: saved && typeof saved.skillsSearch === 'string' ? saved.skillsSearch : '',
    skillsMode: saved && (saved.skillsMode === 'all' || saved.skillsMode === 'user' || saved.skillsMode === 'internal') ? saved.skillsMode : 'all',
    taskGroup: saved && typeof saved.taskGroup === 'string' ? saved.taskGroup : 'ALL',
    workflowOpen: saved && typeof saved.workflowOpen === 'boolean' ? saved.workflowOpen : data.defaultWorkflowOpen,
  };

  const validGroups = new Set(['ALL', ...data.skills.map((s) => s.taskGroup)]);
  if (!validGroups.has(state.taskGroup)) state.taskGroup = 'ALL';

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatArrows(s) {
    return String(s || '').replace(/\\s*->\\s*/g, ' → ');
  }

  function persistSkillsState() {
    if (!vscodeApi || typeof vscodeApi.setState !== 'function') return;
    const prev = (typeof vscodeApi.getState === 'function' && vscodeApi.getState()) || {};
    vscodeApi.setState(
      Object.assign({}, prev, {
        namespace: data.namespace,
        skillsSearch: state.skillsSearch,
        skillsMode: state.skillsMode,
        taskGroup: state.taskGroup,
        workflowOpen: state.workflowOpen,
      }),
    );
  }

  function renderCard(item, showTaskGroup) {
    const statusCls = item.status === 'conflict' ? 'conflict' : item.status === 'enabled' ? 'enabled' : '';
    const statusTxt = item.status === 'conflict' ? 'Conflict' : item.status === 'enabled' ? 'Enabled' : 'Disabled';
    const statusAction = item.status === 'conflict' ? 'openSkillInspector' : 'toggleSkill';
    const statusTitle = item.status === 'conflict' ? 'Resolve active/disabled conflict in Skill Inspector' : 'Click to toggle enabled/disabled';
    const roleLabel = formatArrows(item.role || item.taskGroup);
    return (
      '<div class="sk-card ' + (item.status === 'disabled' ? 'is-disabled' : '') + '" data-open-skill-card="1" data-scope-id="' + esc(item.scopeId) + '" data-skill-name="' + esc(item.name) + '" role="button" tabindex="0">' +
        '<div class="sk-card-top">' +
          '<span class="sk-card-name">/' + esc(item.name) + '</span>' +
          '<button class="sk-status-pill ' + statusCls + '" data-action="' + statusAction + '" data-scope-id="' + esc(item.scopeId) + '" data-skill-name="' + esc(item.name) + '" title="' + esc(statusTitle) + '">' +
            '<span class="status-dot ' + item.status + '"></span>' + statusTxt +
          '</button>' +
        '</div>' +
        '<div class="sk-card-sub">' +
          '<span>' + esc(roleLabel) + '</span>' +
          (item.isInternal ? '<span class="sk-inv-tag">Internal helper</span>' : '') +
        '</div>' +
        '<p class="sk-card-summary">' + esc(item.summary) + '</p>' +
        '<div class="sk-card-foot">' +
          (showTaskGroup ? '<span class="sk-card-produces" title="' + esc(item.taskGroup) + '">' + esc(item.taskGroup) + '</span>' : '') +
          '<span class="sk-card-cta">Inspect →</span>' +
        '</div>' +
      '</div>'
    );
  }

  function syncControls() {
    const searchEl = document.getElementById('sk-search');
    if (searchEl && searchEl.value !== state.skillsSearch) {
      searchEl.value = state.skillsSearch;
    }
    root.querySelectorAll('[data-sk-mode]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-sk-mode') === state.skillsMode);
    });
    root.querySelectorAll('[data-tg]').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-tg') === state.taskGroup);
    });
    const wfCard = document.getElementById('sk-wf-card');
    const wfList = document.getElementById('sk-wf-list');
    const wfToggle = root.querySelector('[data-toggle-wf]');
    if (wfCard && wfList && wfToggle) {
      wfCard.classList.toggle('is-open', state.workflowOpen);
      wfToggle.setAttribute('aria-expanded', state.workflowOpen ? 'true' : 'false');
      if (state.workflowOpen) wfList.removeAttribute('hidden');
      else wfList.setAttribute('hidden', '');
    }
  }

  function renderGrid() {
    const q = state.skillsSearch.trim().toLowerCase();
    const filtered = data.skills.filter((item) => {
      if (state.taskGroup !== 'ALL' && item.taskGroup !== state.taskGroup) return false;
      if (state.skillsMode === 'user' && item.invocationMode === 'model-only') return false;
      if (state.skillsMode === 'internal' && !item.isInternal) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.role || '').toLowerCase().includes(q) ||
        item.taskGroup.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      gridBody.innerHTML = '<div class="sk-empty"><span>No skills match your current filter.</span><button class="btn primary" data-sk-clear="1">Clear filters</button></div>';
      return;
    }

    if (state.taskGroup === 'ALL' && !q) {
      const byGroup = new Map();
      for (const item of filtered) {
        const list = byGroup.get(item.taskGroup) || [];
        list.push(item);
        byGroup.set(item.taskGroup, list);
      }
      const sortedEntries = [...byGroup.entries()].sort((a, b) => {
        if (a[0] === 'Uncategorized') return 1;
        if (b[0] === 'Uncategorized') return -1;
        return a[0].localeCompare(b[0]);
      });
      gridBody.innerHTML = sortedEntries
        .map(([g, list]) => {
          const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name));
          return (
            '<section class="sk-section">' +
              '<div class="sk-section-head"><span class="sk-section-title">' + esc(g) + '</span><span class="sk-section-cnt">' + sorted.length + (sorted.length === 1 ? ' skill' : ' skills') + '</span></div>' +
              '<div class="sk-grid">' + sorted.map((item) => renderCard(item, false)).join('') + '</div>' +
            '</section>'
          );
        })
        .join('');
      return;
    }

    const sorted = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    gridBody.innerHTML = '<div class="sk-grid">' + sorted.map((item) => renderCard(item, Boolean(q))).join('') + '</div>';
  }

  root.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'sk-search') {
      state.skillsSearch = e.target.value;
      persistSkillsState();
      renderGrid();
    }
  });

  root.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-sk-mode]');
    if (modeBtn) {
      state.skillsMode = modeBtn.getAttribute('data-sk-mode') || 'all';
      syncControls();
      persistSkillsState();
      renderGrid();
      return;
    }

    const tgBtn = e.target.closest('[data-tg]');
    if (tgBtn) {
      state.taskGroup = tgBtn.getAttribute('data-tg') || 'ALL';
      syncControls();
      persistSkillsState();
      renderGrid();
      return;
    }

    const toggleWf = e.target.closest('[data-toggle-wf]');
    if (toggleWf) {
      state.workflowOpen = !state.workflowOpen;
      syncControls();
      persistSkillsState();
      return;
    }

    const clearBtn = e.target.closest('[data-sk-clear]');
    if (clearBtn) {
      state.skillsSearch = '';
      state.skillsMode = 'all';
      state.taskGroup = 'ALL';
      syncControls();
      persistSkillsState();
      renderGrid();
      return;
    }

    if (e.target.closest('button')) {
      return;
    }

    const card = e.target.closest('[data-open-skill-card]');
    if (card && vscodeApi) {
      vscodeApi.postMessage({
        type: 'openSkillInspector',
        scopeId: card.getAttribute('data-scope-id') || undefined,
        skillName: card.getAttribute('data-skill-name') || undefined,
      });
    }
  });

  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target && e.target.closest && e.target.closest('button, input')) return;
    const card = e.target && e.target.closest ? e.target.closest('[data-open-skill-card]') : null;
    if (card && vscodeApi) {
      e.preventDefault();
      vscodeApi.postMessage({
        type: 'openSkillInspector',
        scopeId: card.getAttribute('data-scope-id') || undefined,
        skillName: card.getAttribute('data-skill-name') || undefined,
      });
    }
  });

  globalThis.addEventListener('message', (event) => {
    const msg = event && event.data;
    if (!msg || typeof msg !== 'object' || msg.type !== 'skillsStatusUpdated') return;
    if (msg.namespace && msg.namespace !== data.namespace) return;
    if (!Array.isArray(msg.skills)) return;

    const updatesByKey = new Map();
    for (const item of msg.skills) {
      if (item && typeof item.scopeId === 'string' && typeof item.name === 'string' && typeof item.status === 'string') {
        updatesByKey.set(item.scopeId + '::' + item.name, item);
      }
    }
    if (updatesByKey.size === 0) return;

    for (const item of data.skills) {
      const next = updatesByKey.get(item.scopeId + '::' + item.name);
      if (!next) continue;
      item.status = next.status;
    }

    gridBody.querySelectorAll('.sk-card[data-scope-id][data-skill-name]').forEach((card) => {
      const key = card.getAttribute('data-scope-id') + '::' + card.getAttribute('data-skill-name');
      const next = updatesByKey.get(key);
      if (!next) return;
      card.classList.toggle('is-disabled', next.status === 'disabled');
      const pill = card.querySelector('.sk-status-pill');
      if (pill) {
        const statusCls = next.status === 'conflict' ? 'conflict' : next.status === 'enabled' ? 'enabled' : '';
        const statusTxt = next.status === 'conflict' ? 'Conflict' : next.status === 'enabled' ? 'Enabled' : 'Disabled';
        const statusAction = next.status === 'conflict' ? 'openSkillInspector' : 'toggleSkill';
        const statusTitle =
          next.status === 'conflict'
            ? 'Resolve active/disabled conflict in Skill Inspector'
            : 'Click to toggle enabled/disabled';
        pill.className = 'sk-status-pill' + (statusCls ? ' ' + statusCls : '');
        pill.setAttribute('data-action', statusAction);
        pill.setAttribute('title', statusTitle);
        pill.innerHTML = '<span class="status-dot ' + esc(next.status) + '"></span>' + statusTxt;
      }
    });
  });

  if (saved) {
    syncControls();
    renderGrid();
  }
})();
</script>`;
}
