/**
 * TauriStorageAdapter — IPC bridge to Rust backend
 * Implements IStorageAdapter interface (design doc Section 5.3)
 */

import { invoke } from '@tauri-apps/api/core'
import type { FileInfo, IStorageAdapter } from './models'

// Rust command return types
interface RustSearchIndexEntry {
  name: string
  path: string
  content_preview: string
}

// ---- Tauri invoke wrappers ----

/** List all files/dirs in a directory */
export async function listDirectory(dirPath: string): Promise<FileInfo[]> {
  return invoke<FileInfo[]>('list_directory', { dirPath })
}

/** Read a file's contents */
export async function readFile(filePath: string): Promise<string> {
  return invoke<string>('read_file', { filePath })
}

/** Write content to a file */
export async function writeFile(filePath: string, content: string): Promise<void> {
  return invoke<void>('write_file', { filePath, content })
}

/** Create a new empty file */
export async function createFileCmd(filePath: string): Promise<void> {
  return invoke<void>('create_file', { filePath })
}

/** Create a new directory */
export async function createDirCmd(dirPath: string): Promise<void> {
  return invoke<void>('create_dir', { dirPath })
}

/** Delete a file or directory */
export async function deleteFileCmd(filePath: string): Promise<void> {
  return invoke<void>('delete_file', { filePath })
}

/** Rename/move a file */
export async function renameFileCmd(oldPath: string, newPath: string): Promise<void> {
  return invoke<void>('rename_file', { oldPath, newPath })
}

/** Check if a file exists */
export async function fileExistsCmd(filePath: string): Promise<boolean> {
  return invoke<boolean>('file_exists', { filePath })
}

/** Get app data directory path */
export async function getAppDirCmd(): Promise<string> {
  return invoke<string>('get_app_dir')
}

// ---- Search commands ----

/** Build search index from Rust backend (returns file entries for MiniSearch) */
export async function buildSearchIndexCmd(): Promise<RustSearchIndexEntry[]> {
  return invoke<RustSearchIndexEntry[]>('build_search_index')
}

/** Server-side search fallback */
export async function searchFilesCmd(keywords: string[]): Promise<import('./models').SearchResultItem[]> {
  return invoke<import('./models').SearchResultItem[]>('search_files', { keywords })
}

// ---- Tag commands ----

export async function getTagsCmd(filePath: string): Promise<string[]> {
  return invoke<string[]>('get_tags', { filePath })
}

export async function setTagsCmd(filePath: string, tagList: string[]): Promise<void> {
  return invoke<void>('set_tags', { filePath, tagList })
}

export async function getAllTagsCmd(): Promise<Record<string, string[]>> {
  return invoke<Record<string, string[]>>('get_all_tags')
}

export async function buildTagIndexCmd(): Promise<Record<string, string[]>> {
  return invoke<Record<string, string[]>>('build_tag_index')
}

// ---- Archive commands ----

export async function saveSearchArchiveCmd(keywords: string, count: number): Promise<import('./models').SearchArchive[]> {
  return invoke<import('./models').SearchArchive[]>('save_search_archive', { keywords, count })
}

export async function listSearchArchivesCmd(): Promise<import('./models').SearchArchive[]> {
  return invoke<import('./models').SearchArchive[]>('list_search_archives')
}

export async function deleteSearchArchiveCmd(archiveId: string): Promise<import('./models').SearchArchive[]> {
  return invoke<import('./models').SearchArchive[]>('delete_search_archive', { archiveId })
}

// ---- Import/Export commands ----

export async function importFileCmd(sourcePath: string, targetSubdir: string): Promise<string> {
  return invoke<string>('import_file', { sourcePath, targetSubdir })
}

export async function fetchUrlCmd(url: string, fileName: string): Promise<string> {
  return invoke<string>('fetch_url', { url, fileName })
}

export async function exportZipCmd(outputPath: string): Promise<string> {
  return invoke<string>('export_zip', { outputPath })
}

export async function exportHtmlCmd(filePath: string, outputPath: string, options: { embedCss: boolean; generateToc: boolean }): Promise<void> {
  return invoke<void>('export_html', {
    filePath,
    outputPath,
    options: {
      embed_css: options.embedCss,
      generate_toc: options.generateToc,
    },
  })
}

// ---- Workspace commands ----

export async function listWorkspacesCmd(): Promise<import('./models').WorkspaceInfo[]> {
  return invoke<import('./models').WorkspaceInfo[]>('list_workspaces')
}

export async function createWorkspaceCmd(name: string): Promise<import('./models').WorkspaceInfo> {
  return invoke<import('./models').WorkspaceInfo>('create_workspace', { name })
}

export async function deleteWorkspaceCmd(name: string): Promise<void> {
  return invoke<void>('delete_workspace', { name })
}

export async function renameWorkspaceCmd(oldName: string, newName: string): Promise<void> {
  return invoke<void>('rename_workspace', { oldName, newName })
}

export async function getActiveWorkspaceCmd(): Promise<string | null> {
  return invoke<string | null>('get_active_workspace')
}

export async function setActiveWorkspaceCmd(name: string | null): Promise<void> {
  return invoke<void>('set_active_workspace', { name })
}

// ---- Workspace order commands ----

export async function getWorkspaceOrderCmd(): Promise<string[]> {
  return invoke<string[]>('get_workspace_order')
}

export async function saveWorkspaceOrderCmd(order: string[]): Promise<void> {
  return invoke<void>('save_workspace_order', { order })
}

// ---- Reference commands ----

export async function addReferenceCmd(sourcePath: string, targetSubdir: string): Promise<string> {
  return invoke<string>('add_reference', { sourcePath, targetSubdir })
}

export async function convertReferenceCmd(filePath: string): Promise<string> {
  return invoke<string>('convert_reference', { filePath })
}

export async function deleteReferenceCmd(filePath: string): Promise<void> {
  return invoke<void>('delete_reference', { filePath })
}

export async function checkReferencesCmd(): Promise<import('./models').ReferenceCheckResult[]> {
  return invoke<import('./models').ReferenceCheckResult[]>('check_references')
}

export async function getReferenceInfoCmd(filePath: string): Promise<import('./models').ReferenceInfo | null> {
  return invoke<import('./models').ReferenceInfo | null>('get_reference_info', { filePath })
}

/** Refresh stored source_modified_at to current mtime — clears the red dot. */
export async function markReferenceSyncedCmd(filePath: string): Promise<void> {
  return invoke<void>('mark_reference_synced', { filePath })
}

// ---- IStorageAdapter Implementation ----

export const TauriStorageAdapter: IStorageAdapter = {
  readFile,
  writeFile,
  deleteFile: deleteFileCmd,
  listFiles: listDirectory,
  fileExists: fileExistsCmd,
  makeDir: createDirCmd,

  // For desktop, we use the Rust metadata JSON files directly
  // so these KV methods are thin wrappers that delegate to Rust commands
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  getItem: async (_key: string): Promise<string | null> => {
    // Metadata is managed by Rust commands (tags, archives)
    // Individual KV access not needed; use specific tag/archive commands instead
    return null
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  setItem: async (_key: string, _value: string): Promise<void> => {
    // No-op: use specific Rust commands
  },
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  removeItem: async (_key: string): Promise<void> => {
    // No-op: use specific Rust commands
  },
}
