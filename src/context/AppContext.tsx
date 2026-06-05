import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import type { ViewMode, EditorMode, TreeNode, SearchResultItem, SearchArchive, TagIndex } from '../core/models'
import { FileManager, searchEngine, tagManager, importExport } from '../core'
import { listSearchArchivesCmd } from '../core'

interface AppState {
  // View
  viewMode: ViewMode
  editorMode: EditorMode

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

  // Dialog states
  showNewFolderDialog: boolean
  newFolderName: string
  setNewFolderName: (name: string) => void
  confirmCreateFolder: () => Promise<void>
  cancelCreateFolder: () => void

  // Actions
  setViewMode: (mode: ViewMode) => void
  setEditorMode: (mode: EditorMode) => void
  setCurrentFolder: (folder: string) => void

  openFile: (path: string, name: string) => Promise<void>
  saveFile: (content?: string) => Promise<void>
  createNewFile: () => Promise<void>
  createNewFolder: () => Promise<void>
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
  deletePath: (path: string) => Promise<void>
  setCurrentFileContent: (content: string) => void
}

const AppContext = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [viewMode, setViewMode] = useState<ViewMode>('editor')
  const [editorMode, setEditorMode] = useState<EditorMode>('split')
  const [currentFilePath, setCurrentFilePath] = useState<string | null>(null)
  const [currentFileContent, setCurrentFileContent] = useState('')
  const [currentFileName, setCurrentFileName] = useState('')
  const [isDirty, setIsDirty] = useState(false)
  const [currentFolder, setCurrentFolder] = useState('')
  const [fileTree, setFileTree] = useState<TreeNode[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [tagIndex, setTagIndex] = useState<TagIndex>({})
  const [currentFileTags, setCurrentFileTags] = useState<string[]>([])
  const [archives, setArchives] = useState<SearchArchive[]>([])
  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const newFolderNameRef = useRef('')

  const fileManager = useRef(new FileManager())
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // Initialize
  useEffect(() => {
    const init = async () => {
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
  }, [])

  const refreshFileTree = useCallback(async () => {
    setIsLoading(true)
    try {
      const tree = await fileManager.current.buildFileTree('')
      setFileTree(tree)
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

  const openFile = useCallback(async (path: string, name: string) => {
    try {
      const [content, tags] = await Promise.all([
        fileManager.current.readFile(path),
        tagManager.getTags(path),
      ])
      // Derive parent folder from file path
      const lastSep = path.lastIndexOf('/')
      const parentFolder = lastSep >= 0 ? path.substring(0, lastSep) : ''

      // All state updates are synchronous → batched into single render by React 18
      setCurrentFilePath(path)
      setCurrentFileName(name)
      setCurrentFileContent(content)
      setCurrentFileTags(tags)
      setCurrentFolder(parentFolder)
      setIsDirty(false)
      setViewMode('editor')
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

  const createNewFile = useCallback(async () => {
    const baseName = `未命名-${Date.now()}.md`
    const filePath = currentFolder ? `${currentFolder}/${baseName}` : baseName
    try {
      await fileManager.current.createFile(filePath)
      await refreshFileTree()
      await openFile(filePath, baseName)
    } catch (e) {
      console.error('Failed to create file:', e)
    }
  }, [currentFolder, refreshFileTree, openFile])

  const createNewFolder = useCallback(() => {
    newFolderNameRef.current = ''
    setNewFolderName('')
    setShowNewFolderDialog(true)
  }, [])

  const setNewFolderNameAndRef = useCallback((name: string) => {
    newFolderNameRef.current = name
    setNewFolderName(name)
  }, [])

  const confirmCreateFolder = useCallback(async () => {
    const name = newFolderNameRef.current.trim()
    if (!name) return
    const dirPath = currentFolder ? `${currentFolder}/${name}` : name
    setShowNewFolderDialog(false)
    try {
      await fileManager.current.createDir(dirPath)
      await refreshFileTree()
    } catch (e) {
      console.error('Failed to create folder:', e)
    }
  }, [currentFolder, refreshFileTree])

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
  }, [currentFilePath, refreshFileTree])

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
      alert(`删除失败: ${e}`)
    } finally {
      await refreshFileTree()
      await refreshTags()
    }
  }, [currentFilePath, refreshFileTree, refreshTags])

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

  const value: AppState = {
    viewMode, setViewMode,
    editorMode, setEditorMode,
    currentFilePath, currentFileContent, currentFileName, isDirty,
    fileTree, isLoading, currentFolder, setCurrentFolder,
    searchQuery, searchResults, isSearching,
    tagIndex, currentFileTags,
    archives,
    openFile, saveFile, createNewFile, createNewFolder, importFile,
    refreshFileTree, refreshTags, refreshArchives,
    search, clearSearch,
    addTagToCurrentFile, removeTagFromCurrentFile,
    renameCurrentFile, deleteCurrentFile, moveFile, deletePath,
    showNewFolderDialog, newFolderName, setNewFolderName: setNewFolderNameAndRef,
    confirmCreateFolder, cancelCreateFolder,
    setCurrentFileContent: (content: string) => { setCurrentFileContent(content); setIsDirty(true) },
  }

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppState {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

export { importExport }
