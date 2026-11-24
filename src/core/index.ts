// Data Models
export type {
  FileInfo,
  VirtualFolder,
  TreeNode,
  SearchResultItem,
  SearchArchive,
  TagIndex,
  ViewMode,
  WorkspaceInfo,
  ReferenceInfo,
  ReferenceCheckResult,
  IStorageAdapter,
} from './models'

// Storage Adapter
export {
  TauriStorageAdapter,
  createFileCmd,
  createDirCmd,
  renameFileCmd,
  getAppDirCmd,
  buildSearchIndexCmd,
  searchFilesCmd,
  getTagsCmd,
  setTagsCmd,
  getAllTagsCmd,
  buildTagIndexCmd,
  saveSearchArchiveCmd,
  listSearchArchivesCmd,
  deleteSearchArchiveCmd,
  importFileCmd,
  fetchUrlCmd,
  exportZipCmd,
  exportHtmlCmd,
  addReferenceCmd,
  convertReferenceCmd,
  deleteReferenceCmd,
  checkReferencesCmd,
  getReferenceInfoCmd,
  markReferenceSyncedCmd,
} from './TauriStorageAdapter'

// Business Managers
export { FileManager, mergeReferenceStatus } from './FileManager'
export { ConfigManager } from './ConfigManager'
export { VirtualFolderManager } from './VirtualFolderManager'
export { SearchEngine, searchEngine } from './SearchEngine'
export { TagManager, tagManager } from './TagManager'
export { ImportExport, importExport } from './ImportExport'
export { workspaceManager, WORKSPACE_NAME_EMPTY, WORKSPACE_NAME_TOO_LONG } from './WorkspaceManager'
