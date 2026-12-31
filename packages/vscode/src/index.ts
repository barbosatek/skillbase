export {
  collectDocPatternsFromSkills,
  escapeHtml,
  formatArrows,
  formatInlineCode,
  indexSkillsByWorkspacePrecedence,
  serializeSafeInlineJson,
} from './WebviewHtmlUtils.js';
export {
  linkifyWorkflowStep,
  renderNamespaceGuideHtml,
  renderSkillInspectorHtml,
  type NamespaceGuideRenderContext,
  type SkillInspectorRenderContext,
} from './InspectorWebviewRenderer.js';
export {
  buildLearnFlowPayload,
  computeProgressiveConstellationLayout,
  LEARN_FLOW_STYLES,
  LEARN_LAYOUT_METRICS,
  renderLearnFlowScript,
  renderLearnFlowSection,
  resolveDefaultNamespaceSegment,
  type LearnFlowDetourState,
  type LearnFlowSkillMeta,
  type LearnFlowWebviewPayload,
  type NamespaceGuideSegment,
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
export {
  buildSkillGraphPayload,
  renderSkillGraphScript,
  renderSkillGraphSection,
  SKILL_GRAPH_STYLES,
  type SkillGraphWebviewPayload,
  type SkillGraphWebviewSkillMeta,
} from './SkillGraphWebviewRenderer.js';
export {
  buildSkillsDirectoryPayload,
  renderSkillsDirectoryScript,
  renderSkillsDirectorySection,
  SKILLS_DIRECTORY_STYLES,
  type SkillsDirectoryPayload,
  type SkillsDirectoryRenderInput,
  type SkillsDirectorySkillItem,
} from './SkillsDirectoryWebviewRenderer.js';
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
