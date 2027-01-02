export {
  collectDocPatternsFromSkills,
  escapeHtml,
  formatArrows,
  formatInlineCode,
  indexSkillsByWorkspacePrecedence,
  serializeSafeInlineJson,
} from './WebviewHtmlUtils.js';
export {
  renderNamespaceGuideHtml,
  renderSkillInspectorHtml,
  type NamespaceGuideRenderContext,
  type SkillInspectorRenderContext,
} from './InspectorWebviewRenderer.js';
export {
  buildLearnFlowPayload,
  computeProgressiveConstellationLayout,
  computeSingleSkillConstellationLayout,
  LEARN_FLOW_STYLES,
  LEARN_LAYOUT_METRICS,
  renderLearnFlowScript,
  renderLearnFlowSection,
  type LearnFlowDetourState,
  type LearnFlowRenderOptions,
  type LearnFlowSkillMeta,
  type LearnFlowWebviewPayload,
  type NamespaceGuideViewMode,
  type NamespaceGuideWebviewState,
  type ProgressiveConstellationLayout,
  type ProgressiveConstellationLayoutInput,
  type ProgressiveDocDirection,
  type ProgressiveLayoutBounds,
  type ProgressiveLayoutBox,
  type ProgressiveLayoutDetourNode,
  type ProgressiveLayoutDocNode,
  type ProgressiveLayoutHelperNode,
  type ProgressiveLayoutMainNode,
  type SingleSkillConstellationLayout,
  type SingleSkillConstellationLayoutInput,
  type SingleSkillLayoutCenterNode,
  type SingleSkillLayoutSideNode,
} from './LearnFlowWebviewRenderer.js';
export {
  activateSkillBaseExtension,
  type ActivateExtensionOptions,
  type NamespaceGuideStatusSkillUpdate,
  type SkillBaseExtensionHandle,
  type SkillsStatusUpdatedMessage,
} from './SkillBaseExtension.js';
export {
  buildSkillResourceUri,
  SKILL_RESOURCE_SCHEME,
  SkillDecorationProvider,
} from './SkillDecorationProvider.js';
export {
  parseDraggedSkills,
  serializeDraggedSkills,
  SKILL_DRAG_MIME,
  SkillSetsTreeDataProvider,
  type DraggedSkillPayload,
  type SetMemberSkillNode,
  type SetRootTreeNode,
  type SkillSetTreeNode,
} from './SkillSetsTreeDataProvider.js';
export {
  SkillTreeDataProvider,
  type GroupTreeNode,
  type SkillBaseTreeNode,
  type SkillTreeNode,
  type TreeGroupMode,
} from './SkillTreeDataProvider.js';
export { StatusBarController } from './StatusBarController.js';
export type {
  Disposable,
  FileDecorationDescriptor,
  FileDecorationProviderLike,
  FileSystemWatcherHandle,
  MultiQuickPickItem,
  StatusBarHandle,
  TreeCheckboxChange,
  TreeDataProviderLike,
  TreeDragAndDropAdapter,
  TreeItemDescriptor,
  TreeViewBadge,
  TreeViewHandle,
  TreeViewOptions,
  VsCodeHost,
  WebviewPanelHandle,
} from './vscodeApi.js';
export { WorkspaceWatcher, type WorkspaceWatcherOptions } from './WorkspaceWatcher.js';
