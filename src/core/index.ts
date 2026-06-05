// Data Models
export type {
  FileInfo,
  VirtualFolder,
  TreeNode,
  SearchResultItem,
  SearchArchive,
  TagIndex,
  ViewMode,
  EditorMode,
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
} from './TauriStorageAdapter'

// Business Managers
export { FileManager } from './FileManager'
export { ConfigManager } from './ConfigManager'
export { VirtualFolderManager } from './VirtualFolderManager'
export { SearchEngine, searchEngine } from './SearchEngine'
export { TagManager, tagManager } from './TagManager'
export { ImportExport, importExport } from './ImportExport'
