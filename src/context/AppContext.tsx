import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import type { ViewMode, TreeNode, SearchResultItem, SearchArchive, TagIndex, WorkspaceInfo } from '../core/models'
import type { ReferenceInfo } from '../core/models'
import { FileManager, searchEngine, tagManager, importExport, workspaceManager, WORKSPACE_NAME_EMPTY, WORKSPACE_NAME_TOO_LONG } from '../core'
import { addReferenceCmd, convertReferenceCmd, deleteReferenceCmd, checkReferencesCmd, getReferenceInfoCmd, markReferenceSyncedCmd } from '../core'
import { listSearchArchivesCmd } from '../core'
import { mergeReferenceStatus } from '../core/FileManager'
import { dicts, type Lang } from '../i18n'

interface AppState {
  // View
  viewMode: ViewMode

  // Language
  lang: Lang
  setLang: (lang: Lang) => void
  toggleLang: () => void

  // Workspace
  activeWorkspace: string | null
  workspaceList: WorkspaceInfo[]
  refreshWorkspaces: () => Promise<void>
  switchWorkspace: (name: string | null) => Promise<void>
  createWorkspace: (name: string) => Promise<WorkspaceInfo>
  deleteWorkspace: (name: string) => Promise<void>
  renameWorkspace: (oldName: string, newName: string) => Promise<void>
  reorderWorkspaces: (orderedNames: string[]) => Promise<void>

  // Current file
  currentFilePath: string | null
  currentFileContent: string
  currentFileName: string
  isDirty: boolean

  // File tree
  fileTree: TreeNode[]
  isLoading: boolean
  currentFolder: string

  // Search
  searchQuery: string
  searchResults: SearchResultItem[]
  isSearching: boolean

  // Tags
  tagIndex: TagIndex
  currentFileTags: string[]

  // Archives
  archives: SearchArchive[]

  // References
  currentFileReference: ReferenceInfo | null
  currentFileReferenceMissing: boolean
  addReference: () => Promise<void>
  convertToLocal: (path: string) => Promise<void>
  deleteReference: (path: string) => Promise<void>

  // Dialog states
  showNewFolderDialog: boolean
  newFolderName: string
  newFolderParentPath: string
  setNewFolderName: (name: string) => void
  confirmCreateFolder: () => Promise<void>
  cancelCreateFolder: () => void

  // Actions
  setViewMode: (mode: ViewMode) => void
  setCurrentFolder: (folder: string) => void

  openFile: (path: string, name: string) => Promise<void>
  saveFile: (content?: string) => Promise<void>
  createNewFile: (parentFolder?: string) => Promise<void>
  createNewFolder: (parentFolder?: string) => void
  importFile: () => Promise<void>

  refreshFileTree: () => Promise<void>
  refreshTags: () => Promise<void>
  refreshArchives: () => Promise<void>

  search: (query: string) => void
  clearSearch: () => void

  addTagToCurrentFile: (tag: string) => Promise<void>
  removeTagFromCurrentFile: (tag: string) => Promise<void>
  renameCurrentFile: (newName: string) => Promise<void>
  deleteCurrentFile: () => Promise<void>
  moveFile: (sourcePath: string, targetDir: string) => Promise<void>
  renamePath: (path: string, newName: string) => Promise<void>
  renameFolderPath: (path: string, newName: string) => Promise<void>
  deletePath: (path: string) => Promise<void>
  setCurrentFileContent: (content: string) => void
}

const AppContext = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [viewMode, setViewMode] = useState<ViewMode>('editor')
  const [lang, setLang] = useState<Lang>(() => {
    const stored = localStorage.getItem('mdreader-lang')
    return stored === 'en' ? 'en' : 'zh'
  })
  const [currentFilePath, setCurrentFilePath] = useState<string | null>(null)
  const [currentFileContent, setCurrentFileContent] = useState('')
  const [currentFileName, setCurrentFileName] = useState('')
  const [isDirty, setIsDirty] = useState(false)
  const [currentFolder, setCurrentFolderState] = useState('')
  const currentFolderRef = useRef(currentFolder)
  // Synchronous setter: updates both ref and state so async callbacks always read latest value
  const setCurrentFolder = useCallback((folder: string) => {
    currentFolderRef.current = folder
    setCurrentFolderState(folder)
  }, [])
  const [fileTree, setFileTree] = useState<TreeNode[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [tagIndex, setTagIndex] = useState<TagIndex>({})
  const [currentFileTags, setCurrentFileTags] = useState<string[]>([])
  const [archives, setArchives] = useState<SearchArchive[]>([])
  const [currentFileReference, setCurrentFileReference] = useState<ReferenceInfo | null>(null)
  const [currentFileReferenceMissing, setCurrentFileReferenceMissing] = useState(false)
  const [activeWorkspace, setActiveWorkspace] = useState<string | null>(null)
  const [workspaceList, setWorkspaceList] = useState<WorkspaceInfo[]>([])
  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const [newFolderParentPath, setNewFolderParentPath] = useState('')
  const newFolderNameRef = useRef('')
  const newFolderParentRef = useRef('')

  const fileManager = useRef(new FileManager())
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // Persist language and keep the document language attribute in sync
  useEffect(() => {
    localStorage.setItem('mdreader-lang', lang)
    document.documentElement.setAttribute('lang', lang === 'zh' ? 'zh-CN' : 'en')
  }, [lang])

  const toggleLang = useCallback(() => {
    setLang(prev => (prev === 'zh' ? 'en' : 'zh'))
  }, [])

  const t = dicts[lang]

  // Map core validation error codes to localized messages
  const localizeError = useCallback((e: unknown): string => {
    const message = e instanceof Error ? e.message : String(e)
    if (message.includes(WORKSPACE_NAME_EMPTY)) return t.appContext.workspaceNameEmpty
    if (message.includes(WORKSPACE_NAME_TOO_LONG)) return t.appContext.workspaceNameTooLong
    return message
  }, [t])

  // Refresh workspace list from backend
  const refreshWorkspaces = useCallback(async () => {
    try {
      const list = await workspaceManager.list()
      setWorkspaceList(list)
    } catch (e) {
      console.error('Failed to list workspaces:', e)
    }
  }, [])

  // Switch workspace and reload all data
  const switchWorkspace = useCallback(async (name: string | null) => {
    try {
      await workspaceManager.setActive(name)
      setActiveWorkspace(name)
      // Close current file
      setCurrentFilePath(null)
      setCurrentFileName('')
      setCurrentFileContent('')
      setIsDirty(false)
      // Reload everything
      const tree = await fileManager.current.buildFileTree('')
      setFileTree(tree)
      // Reload search index
      await searchEngine.rebuildIndex()
      // Reload tags
      await tagManager.initialize()
      setTagIndex(tagManager.getTagIndex())
      setCurrentFileTags([])
      setCurrentFileReference(null)
      setCurrentFileReferenceMissing(false)
      // Reload archives
      const list = await listSearchArchivesCmd()
      setArchives(list)
      // Check reference updates
      try {
        const checks = await checkReferencesCmd()
        setFileTree(prev => mergeReferenceStatus(prev, checks))
      } catch (e) {
        console.error('Failed to check references:', e)
      }
      // Refresh workspace list to update file counts
      await refreshWorkspaces()
    } catch (e) {
      console.error('Failed to switch workspace:', e)
    }
  }, [refreshWorkspaces])

  const createWorkspaceAction = useCallback(async (name: string): Promise<WorkspaceInfo> => {
    try {
      const ws = await workspaceManager.create(name)
      await refreshWorkspaces()
      return ws
    } catch (e) {
      const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
      await tauriMsg(localizeError(e), { title: t.appContext.createFailed, kind: 'error' })
      throw e
    }
  }, [refreshWorkspaces, t, localizeError])

  const deleteWorkspaceAction = useCallback(async (name: string): Promise<void> => {
    try {
      await workspaceManager.delete(name)
      if (activeWorkspace === name) {
        await switchWorkspace("Default")
      }
      await refreshWorkspaces()
    } catch (e) {
      const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
      await tauriMsg(localizeError(e), { title: t.appContext.deleteFailed, kind: 'error' })
    }
  }, [refreshWorkspaces, activeWorkspace, switchWorkspace, t, localizeError])

  const renameWorkspaceAction = useCallback(async (oldName: string, newName: string): Promise<void> => {
    try {
      await workspaceManager.rename(oldName, newName)
      if (activeWorkspace === oldName) {
        setActiveWorkspace(newName)
      }
      await refreshWorkspaces()
    } catch (e) {
      const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
      await tauriMsg(localizeError(e), { title: t.appContext.renameFailed, kind: 'error' })
    }
  }, [refreshWorkspaces, activeWorkspace, t, localizeError])

  const reorderWorkspacesAction = useCallback(async (orderedNames: string[]) => {
    // Update local state immediately
    setWorkspaceList(prev => {
      const map = new Map(prev.map(w => [w.name, w]))
      return orderedNames.map(n => map.get(n)!).filter(Boolean)
    })
    // Persist to disk (fire-and-forget)
    try {
      await workspaceManager.saveOrder(orderedNames)
    } catch (e) {
      console.error('保存工作区排序失败:', e)
    }
  }, [])

  const refreshFileTree = useCallback(async () => {
    setIsLoading(true)
    try {
      const tree = await fileManager.current.buildFileTree('')
      // Check reference status so updated/missing indicators are shown
      try {
        const checks = await checkReferencesCmd()
        setFileTree(mergeReferenceStatus(tree, checks))
      } catch {
        setFileTree(tree)
      }
    } catch (e) {
      console.error('Failed to build file tree:', e)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const refreshTags = useCallback(async () => {
    const tags = await tagManager.getTags(currentFilePath || '')
    setCurrentFileTags(tags)
    setTagIndex(tagManager.getTagIndex())
  }, [currentFilePath])

  const refreshArchives = useCallback(async () => {
    try {
      const list = await listSearchArchivesCmd()
      setArchives(list)
    } catch {
      // Archives may not exist yet
    }
  }, [])

  // ── Reference file actions (must be after refreshFileTree / refreshArchives) ──

  const addReference = useCallback(async () => {
    try {
      const { open } = await import('@tauri-apps/plugin-dialog')
      const selected = await open({
        multiple: false,
        filters: [{ name: 'Markdown', extensions: ['md'] }],
      })
      if (!selected) return
      const sourcePath = typeof selected === 'string' ? selected : (selected as string)
      const originalName = sourcePath.split(/[/\\]/).pop() || ''
      const actualPath = await addReferenceCmd(sourcePath, currentFolder)
      const actualName = actualPath.split('/').pop() || ''
      if (actualName !== originalName) {
        const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
        await tauriMsg(t.appContext.nameConflictMessage(originalName, actualName), { title: t.appContext.nameConflict, kind: 'info' })
      }
      await refreshFileTree()
    } catch (e) {
      const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
      await tauriMsg(String(e), { title: t.appContext.addReferenceFailed, kind: 'error' })
    }
  }, [currentFolder, refreshFileTree, t])

  const convertToLocal = useCallback(async (path: string) => {
    try {
      const newPath = await convertReferenceCmd(path)
      if (currentFilePath === path) {
        setCurrentFilePath(newPath)
        setCurrentFileReference(null)
        setCurrentFileReferenceMissing(false)
      }
      await refreshFileTree()
    } catch (e) {
      const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
      await tauriMsg(String(e), { title: t.appContext.convertFailed, kind: 'error' })
    }
  }, [currentFilePath, refreshFileTree, t])

  const deleteReferenceAction = useCallback(async (path: string) => {
    try {
      await deleteReferenceCmd(path)
      if (currentFilePath === path) {
        setCurrentFilePath(null)
        setCurrentFileName('')
        setCurrentFileContent('')
        setCurrentFileReference(null)
        setCurrentFileReferenceMissing(false)
        setIsDirty(false)
      }
      await refreshFileTree()
    } catch (e) {
      const { message: tauriMsg } = await import('@tauri-apps/plugin-dialog')
      await tauriMsg(String(e), { title: t.appContext.deleteReferenceFailed, kind: 'error' })
    }
  }, [currentFilePath, refreshFileTree, t])

  const openFile = useCallback(async (path: string, name: string) => {
    try {
      const [content, tags, refInfo] = await Promise.all([
        fileManager.current.readFile(path),
        tagManager.getTags(path),
        getReferenceInfoCmd(path),
      ])
      const lastSep = path.lastIndexOf('/')
      const parentFolder = lastSep >= 0 ? path.substring(0, lastSep) : ''

      setCurrentFilePath(path)
      setCurrentFileName(name)
      setCurrentFileContent(content)
      setCurrentFileTags(tags)
      setCurrentFolder(parentFolder)
      setCurrentFileReference(refInfo ?? null)
      setCurrentFileReferenceMissing(false)
      setIsDirty(false)
      setViewMode('editor')

      // Check reference updates for the tree
      if (refInfo) {
        // Refresh stored mtime so the red dot disappears
        await markReferenceSyncedCmd(path)
        const checks = await checkReferencesCmd()
        setFileTree(prev => mergeReferenceStatus(prev, checks))
        const openedCheck = checks.find(c => c.path === path)
        setCurrentFileReferenceMissing(openedCheck?.is_missing ?? false)
      }
    } catch (e) {
      console.error('Failed to open file:', e)
    }
  }, [])

  const saveFile = useCallback(async (content?: string) => {
    if (!currentFilePath) return
    const data = content ?? currentFileContent
    try {
      await fileManager.current.writeFile(currentFilePath, data)
      if (!content) setCurrentFileContent(data)
      setIsDirty(false)
      searchEngine.updateFile(currentFilePath, currentFileName, currentFilePath, data)
    } catch (e) {
      console.error('Failed to save file:', e)
    }
  }, [currentFilePath, currentFileContent, currentFileName])

  const createNewFile = useCallback(async (parentFolder?: string) => {
    const folder = parentFolder ?? currentFolderRef.current
    const baseName = `${t.appContext.untitled}-${Date.now()}.md`
    const filePath = folder ? `${folder}/${baseName}` : baseName
    try {
      await fileManager.current.createFile(filePath)
      await refreshFileTree()
      await openFile(filePath, baseName)
      setCurrentFolder(folder)
    } catch (e) {
      console.error('Failed to create file:', e)
    }
  }, [refreshFileTree, openFile, t])

  const createNewFolder = useCallback((parentFolder?: string) => {
    const parent = parentFolder ?? ''
    newFolderParentRef.current = parent
    newFolderNameRef.current = ''
    setNewFolderName('')
    setNewFolderParentPath(parent)
    setShowNewFolderDialog(true)
  }, [])

  const setNewFolderNameAndRef = useCallback((name: string) => {
    newFolderNameRef.current = name
    setNewFolderName(name)
  }, [])

  const confirmCreateFolder = useCallback(async () => {
    const name = newFolderNameRef.current.trim()
    if (!name) return
    const folder = newFolderParentRef.current || currentFolderRef.current
    const dirPath = folder ? `${folder}/${name}` : name
    setShowNewFolderDialog(false)
    try {
      await fileManager.current.createDir(dirPath)
      await refreshFileTree()
    } catch (e) {
      console.error('Failed to create folder:', e)
    }
  }, [refreshFileTree])

  const cancelCreateFolder = useCallback(() => {
    setShowNewFolderDialog(false)
  }, [])

  const importFile = useCallback(async () => {
    try {
      // Use Tauri dialog to pick a file
      const { open } = await import('@tauri-apps/plugin-dialog')
      const selected = await open({
        multiple: false,
        filters: [{ name: 'Markdown', extensions: ['md', 'txt'] }],
      })
      if (selected) {
        const sourcePath = typeof selected === 'string' ? selected : selected
        // Determine subdirectory from current file context
        const result = await importExport.importFile(sourcePath as string, currentFolder)
        await refreshFileTree()
        console.log('Imported:', result)
      }
    } catch (e) {
      console.error('Failed to import file:', e)
    }
  }, [currentFolder, refreshFileTree])

  const deleteCurrentFile = useCallback(async () => {
    if (!currentFilePath) return
    if (currentFileReference) {
      alert(t.appContext.referenceCannotDelete)
      return
    }
    try {
      await fileManager.current.deleteFile(currentFilePath)
      setCurrentFilePath(null)
      setCurrentFileName('')
      setCurrentFileContent('')
      setIsDirty(false)
      await refreshFileTree()
      searchEngine.removeFile(currentFilePath)
    } catch (e) {
      console.error('Failed to delete file:', e)
    }
  }, [currentFilePath, currentFileReference, refreshFileTree, t])

  const moveFile = useCallback(async (sourcePath: string, targetDir: string) => {
    if (!sourcePath || targetDir === undefined) return
    try {
      const fileName = sourcePath.includes('/')
        ? sourcePath.substring(sourcePath.lastIndexOf('/') + 1)
        : sourcePath
      const targetPath = targetDir ? `${targetDir}/${fileName}` : fileName

      if (targetPath === sourcePath) return

      // Check for name conflict
      const targetExists = await fileManager.current.fileExists(targetPath)
      const finalPath = targetExists
        ? (targetDir ? `${targetDir}/${fileName.replace('.md', '')}_${Date.now()}.md` : `${fileName.replace('.md', '')}_${Date.now()}.md`)
        : targetPath

      // Migrate tags
      const sourceTags = await tagManager.getTags(sourcePath)
      await fileManager.current.rename(sourcePath, finalPath)
      if (sourceTags.length > 0) {
        await tagManager.setTags(finalPath, sourceTags)
        await tagManager.setTags(sourcePath, [])
      }

      // Update search index
      searchEngine.removeFile(sourcePath)
      searchEngine.updateFile(finalPath, fileName, finalPath, currentFileContent)

      // If moved file is currently open, update path
      if (currentFilePath === sourcePath) {
        setCurrentFilePath(finalPath)
        setCurrentFileName(fileName)
        const parentFolder = finalPath.includes('/')
          ? finalPath.substring(0, finalPath.lastIndexOf('/'))
          : ''
        setCurrentFolder(parentFolder)
      }

      await refreshFileTree()
      await refreshTags()
    } catch (e) {
      console.error('Failed to move file:', e)
    }
  }, [currentFilePath, currentFileContent, refreshFileTree, refreshTags])

  const deletePath = useCallback(async (path: string) => {
    if (!path) return
    // Check if path is a referenced file
    try {
      const refInfo = await getReferenceInfoCmd(path)
      if (refInfo) {
        alert(t.appContext.referenceCannotDelete)
        return
      }
    } catch {
      // If check fails, proceed with deletion
    }
    try {
      // If the deleted path is or contains the current file, reset editor
      if (currentFilePath === path || currentFilePath?.startsWith(path + '/')) {
        setCurrentFilePath(null)
        setCurrentFileName('')
        setCurrentFileContent('')
        setIsDirty(false)
      }

      await fileManager.current.deleteFile(path)
      searchEngine.removeFile(path)

      // Remove tags for this path and any children
      if (path.endsWith('/') || currentFilePath?.startsWith(path + '/')) {
        await tagManager.setTags(path, [])
      }
    } catch (e) {
      console.error('Failed to delete path:', e)
      alert(t.appContext.deleteFailedWithError(String(e)))
    } finally {
      await refreshFileTree()
      await refreshTags()
    }
  }, [currentFilePath, refreshFileTree, refreshTags, t])

  const renamePath = useCallback(async (path: string, newName: string) => {
    if (!path || !newName.trim()) return
    const nameWithExt = newName.trim().endsWith('.md') ? newName.trim() : `${newName.trim()}.md`
    const dir = path.includes('/') ? path.substring(0, path.lastIndexOf('/')) : ''
    const newPath = dir ? `${dir}/${nameWithExt}` : nameWithExt
    if (newPath === path) return
    try {
      // Migrate tags
      const tags = await tagManager.getTags(path)
      await fileManager.current.rename(path, newPath)
      // Update search index
      searchEngine.removeFile(path)
      searchEngine.updateFile(newPath, nameWithExt, newPath, currentFileContent)
      if (tags.length > 0) {
        await tagManager.setTags(newPath, tags)
        await tagManager.setTags(path, [])
      }
      // Update if current file
      if (currentFilePath === path) {
        setCurrentFilePath(newPath)
        setCurrentFileName(nameWithExt)
      }
    } catch (e) {
      console.error('Failed to rename:', e)
      alert(t.appContext.renameFailedWithError(String(e)))
    } finally {
      await refreshFileTree()
      await refreshTags()
    }
  }, [currentFilePath, currentFileContent, refreshFileTree, refreshTags, t])

  const renameFolderPath = useCallback(async (path: string, newName: string) => {
    if (!path || !newName.trim()) return
    const dir = path.includes('/') ? path.substring(0, path.lastIndexOf('/')) : ''
    const newPath = dir ? `${dir}/${newName.trim()}` : newName.trim()
    if (newPath === path) return
    try {
      await fileManager.current.rename(path, newPath)
      // Update currentFolder if renamed folder contains it
      if (currentFolder === path || currentFolder?.startsWith(path + '/')) {
        const newCurrentFolder = currentFolder === path
          ? newPath
          : newPath + currentFolder.substring(path.length)
        setCurrentFolder(newCurrentFolder)
      }
      // Update currentFilePath if it's under the renamed folder
      if (currentFilePath?.startsWith(path + '/')) {
        setCurrentFilePath(newPath + currentFilePath.substring(path.length))
      }
    } catch (e) {
      console.error('Failed to rename folder:', e)
      alert(t.appContext.renameFailedWithError(String(e)))
    } finally {
      await refreshFileTree()
    }
  }, [currentFolder, currentFilePath, refreshFileTree, t])

  const search = useCallback((query: string) => {
    setSearchQuery(query)
    if (searchTimer.current) clearTimeout(searchTimer.current)

    searchTimer.current = setTimeout(() => {
      if (!query.trim()) {
        setSearchResults([])
        setIsSearching(false)
        return
      }
      setIsSearching(true)
      const results = searchEngine.search(query)
      setSearchResults(results)
      setIsSearching(false)
    }, 300) // debounce 300ms
  }, [])

  const clearSearch = useCallback(() => {
    setSearchQuery('')
    setSearchResults([])
    setIsSearching(false)
  }, [])

  const addTagToCurrentFile = useCallback(async (tag: string) => {
    if (!currentFilePath) return
    await tagManager.addTag(currentFilePath, tag)
    await refreshTags()
  }, [currentFilePath, refreshTags])

  const removeTagFromCurrentFile = useCallback(async (tag: string) => {
    if (!currentFilePath) return
    await tagManager.removeTag(currentFilePath, tag)
    await refreshTags()
  }, [currentFilePath, refreshTags])

  const renameCurrentFile = useCallback(async (newName: string) => {
    if (!currentFilePath || !newName.trim()) return
    try {
      // Build new path: keep same directory, change filename
      const lastSep = currentFilePath.lastIndexOf('/')
      const dir = lastSep >= 0 ? currentFilePath.substring(0, lastSep + 1) : ''
      const nameWithExt = newName.endsWith('.md') ? newName : `${newName}.md`
      const newPath = dir + nameWithExt

      if (newPath === currentFilePath) return

      // Save current content to disk before renaming
      await fileManager.current.writeFile(currentFilePath, currentFileContent)
      setIsDirty(false)

      // Migrate tags to new path
      const currentTags = await tagManager.getTags(currentFilePath)

      // Rename on disk
      await fileManager.current.rename(currentFilePath, newPath)

      // Move tags to new path
      if (currentTags.length > 0) {
        await tagManager.setTags(newPath, currentTags)
        await tagManager.setTags(currentFilePath, [])
      }

      // Update search index
      searchEngine.removeFile(currentFilePath)
      searchEngine.updateFile(newPath, nameWithExt, newPath, currentFileContent)

      // Update state (file tree and display name update in the same batch)
      setCurrentFilePath(newPath)
      setCurrentFileName(nameWithExt)

      await refreshFileTree()
      await refreshTags()
    } catch (e) {
      console.error('Failed to rename file:', e)
    }
  }, [currentFilePath, currentFileContent, refreshFileTree, refreshTags])

  // Initialize — placed after all function declarations to satisfy react-hooks/immutability
  useEffect(() => {
    const init = async () => {
      await refreshWorkspaces()
      // Restore active workspace and sync to Rust managed state
      const active = await workspaceManager.getActive()
      await workspaceManager.setActive(active)
      setActiveWorkspace(active)
      await refreshFileTree()
      await refreshArchives()
      try {
        await searchEngine.rebuildIndex()
        await tagManager.initialize()
        setTagIndex(tagManager.getTagIndex())
      } catch (e) {
        console.error('Failed to initialize search/tags:', e)
      }
    }
    init()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- init effect intentionally runs once on mount
  }, [])

  const value: AppState = {
    viewMode, setViewMode,
    lang, setLang, toggleLang,
    activeWorkspace, workspaceList,
    refreshWorkspaces, switchWorkspace,
    createWorkspace: createWorkspaceAction,
    deleteWorkspace: deleteWorkspaceAction,
    renameWorkspace: renameWorkspaceAction,
    reorderWorkspaces: reorderWorkspacesAction,
    currentFilePath, currentFileContent, currentFileName, isDirty,
    fileTree, isLoading, currentFolder, setCurrentFolder,
    searchQuery, searchResults, isSearching,
    tagIndex, currentFileTags,
    archives,
    currentFileReference,
    currentFileReferenceMissing,
    addReference,
    convertToLocal,
    deleteReference: deleteReferenceAction,
    openFile, saveFile, createNewFile, createNewFolder, importFile,
    refreshFileTree, refreshTags, refreshArchives,
    search, clearSearch,
    addTagToCurrentFile, removeTagFromCurrentFile,
    renameCurrentFile, deleteCurrentFile, moveFile, renamePath, renameFolderPath, deletePath,
    showNewFolderDialog, newFolderName, newFolderParentPath, setNewFolderName: setNewFolderNameAndRef,
    confirmCreateFolder, cancelCreateFolder,
    setCurrentFileContent: (content: string) => { setCurrentFileContent(content); setIsDirty(true) },
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppState {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

// eslint-disable-next-line react-refresh/only-export-components
export { importExport }
