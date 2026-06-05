/**
 * MDReader Data Models
 * Aligned with design document v7.0, Section 5.1
 */

/** File metadata returned from Rust backend */
export interface FileInfo {
  name: string
  path: string          // relative path from files root
  size: number
  modified_at: string   // ISO 8601
  is_dir: boolean
}

/** Virtual folder entry parsed from .files.md */
export interface VirtualFolder {
  id: string
  name: string
  parentId: string | null
  order: number
}

/** File tree node for UI rendering */
export interface TreeNode {
  name: string
  path: string
  is_dir: boolean
  is_virtual: boolean
  children: TreeNode[]
  file_count?: number
  expanded?: boolean
}

/** Search result from MiniSearch */
export interface SearchResultItem {
  name: string
  path: string
  score: number
  snippet: string
  matched_in_filename: boolean
}

/** Search archive entry */
export interface SearchArchive {
  id: string
  keywords: string
  timestamp: string   // ISO 8601
  count: number
}

/** Tag index: tag name → list of file paths */
export type TagIndex = Record<string, string[]>

/** App view modes */
export type ViewMode = 'editor' | 'search' | 'archive' | 'tagSearch'

/** Editor display mode */
export type EditorMode = 'edit' | 'preview' | 'split'

/** Storage adapter interface (design doc Section 5.3) */
export interface IStorageAdapter {
  // File operations
  readFile(path: string): Promise<string>
  writeFile(path: string, content: string): Promise<void>
  deleteFile(path: string): Promise<void>
  listFiles(dirPath: string): Promise<FileInfo[]>
  fileExists(path: string): Promise<boolean>
  makeDir(path: string): Promise<void>

  // Key-value metadata
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}
