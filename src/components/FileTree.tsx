import { useState, useRef, useEffect, useCallback } from 'react'
import type { TreeNode } from '../core/models'
import { useApp } from '../context/AppContext'
import { useContextMenu } from './ContextMenu'
import { tokens } from '../styles/tokens'
import { useI18n } from '../i18n/useI18n'
import { ChevronRight as ChevronRightIcon, Folder, File, Link as LinkIcon, TriangleAlert, FolderOpen, Trash2, Pencil } from 'lucide-react'

// ---- Styles ----

const treeItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 16px',
  cursor: 'pointer',
  transition: 'background 150ms ease',
  fontSize: tokens.fontSize.sm,
  color: 'var(--color-textPrimary)',
  whiteSpace: 'nowrap',
  userSelect: 'none',
}

const treeChildrenStyle: React.CSSProperties = {
  overflow: 'hidden',
}

// ---- Context Menu ----

// ---- Tree Node Props ----

interface TreeNodeItemProps {
  node: TreeNode
  depth: number
  activePath: string | null
  onFileClick: (path: string, name: string) => void
  onDirClick: (path: string) => void
  onContextMenu?: (e: React.MouseEvent, node: TreeNode, isDir: boolean) => void
  dropTarget: string | null
  editingFolder: string | null
  editingFolderName: string
  onEditingFolderNameChange: (name: string) => void
  onCommitFolderRename: () => void
  onCancelFolderRename: () => void
}

// ---- Tree Node Component ----

function TreeNodeItem({ node, depth, activePath, dropTarget, onFileClick, onDirClick, onContextMenu, editingFolder, editingFolderName, onEditingFolderNameChange, onCommitFolderRename, onCancelFolderRename }: TreeNodeItemProps) {
  const { currentFolder } = useApp()
  const hasChildren = node.children && node.children.length > 0
  const isDir = node.is_dir || hasChildren

  const shouldAutoExpand = isDir && currentFolder &&
    (currentFolder === node.path || currentFolder.startsWith(node.path + '/'))
  const [expanded, setExpanded] = useState((node.expanded ?? false) || shouldAutoExpand)

  const isActive = node.path === activePath
  const isFolderActive = isDir && node.path === currentFolder
  const isDropTarget = dropTarget === node.path

  const paddingLeft = 16 + depth * 20

  // ---- Background colors ----

  let bgColor: string
  if (isDropTarget) {
    bgColor = 'var(--color-accentLight)'
  } else if (isActive) {
    bgColor = 'var(--color-sidebarActive)'
  } else if (isFolderActive) {
    bgColor = 'var(--color-accentLight)'
  } else {
    bgColor = 'transparent'
  }

  // Reference file visual styling
  const isReferenced = node.is_referenced ?? false
  const isReferencedUpdated = node.is_referenced_updated ?? false
  const isReferencedMissing = node.is_referenced_missing ?? false

  // Override background for referenced files
  if (isReferenced && !isActive && !isFolderActive && !isDropTarget) {
    if (isReferencedMissing) {
      bgColor = 'rgba(239, 68, 68, 0.06)'
    } else {
      bgColor = 'rgba(59, 130, 246, 0.08)'
    }
  }

  return (
    <>
      <div
        data-path={node.path}
        data-is-dir={isDir ? 'true' : 'false'}
        data-is-referenced={node.is_referenced ? 'true' : 'false'}
        style={{
          ...treeItemStyle,
          paddingLeft,
          backgroundColor: bgColor,
          outline: isDropTarget ? '2px solid var(--color-accent)' : 'none',
          outlineOffset: -2,
        }}
        onClick={() => {
          if (isDir) {
            onDirClick(node.path)
            setExpanded(!expanded)
          } else {
            onFileClick(node.path, node.name)
          }
        }}
        onContextMenu={e => {
          e.preventDefault()
          onContextMenu?.(e, node, isDir)
        }}
      >
        {isDir && <ChevronRightIcon size={14} strokeWidth={2.5} style={{ transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 150ms ease', flexShrink: 0, color: 'var(--color-textTertiary)' }} />}
        {!isDir && <span style={{ width: 14, flexShrink: 0 }} />}
        {node.is_dir ? <Folder size={16} fill="#F59E0B" stroke="none" style={{ flexShrink: 0 }} /> : (isReferenced ? (
          <span style={{ fontSize: 14, flexShrink: 0, display: 'flex', alignItems: 'center' }}>{isReferencedMissing ? <TriangleAlert size={14} strokeWidth={2} color="#EF4444" /> : <LinkIcon size={14} strokeWidth={2} />}</span>
        ) : (
          <File size={16} strokeWidth={2} style={{ color: 'var(--color-accent)', flexShrink: 0 }} />
        ))}
        {isDir && node.path === editingFolder ? (
          <input
            value={editingFolderName}
            onChange={e => onEditingFolderNameChange(e.target.value)}
            onBlur={onCommitFolderRename}
            onKeyDown={e => {
              if (e.key === 'Enter') onCommitFolderRename()
              else if (e.key === 'Escape') onCancelFolderRename()
            }}
            autoFocus
            style={{
              flex: 1, minWidth: 0,
              fontSize: tokens.fontSize.sm, fontFamily: 'inherit',
              color: 'var(--color-textPrimary)', background: 'var(--color-contentSurface)',
              border: '1px solid var(--color-accent)', borderRadius: 4,
              padding: '2px 6px', outline: 'none',
            }}
            onClick={e => e.stopPropagation()}
          />
        ) : (
          <span style={{
            flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
            textDecoration: isReferencedMissing ? 'line-through' : 'none',
            borderBottom: isReferenced ? '1.5px dotted rgba(59, 130, 246, 0.5)' : 'none',
          }}>
            {node.name}
          </span>
        )}
        {isReferencedUpdated && (
          <span style={{
            width: 8, height: 8, borderRadius: '50%',
            backgroundColor: '#EF4444', flexShrink: 0,
          }} />
        )}
        {node.file_count !== undefined && node.file_count > 0 && (
          <span style={{ fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)', flexShrink: 0 }}>
            {node.file_count}
          </span>
        )}
      </div>
      {hasChildren && expanded && (
        <div style={treeChildrenStyle}>
          {node.children.map((child, i) => (
            <TreeNodeItem
              key={child.path || i}
              node={child}
              depth={depth + 1}
              activePath={activePath}
              dropTarget={dropTarget}
              onFileClick={onFileClick}
              onDirClick={onDirClick}
              onContextMenu={onContextMenu}
              editingFolder={editingFolder}
              editingFolderName={editingFolderName}
              onEditingFolderNameChange={onEditingFolderNameChange}
              onCommitFolderRename={onCommitFolderRename}
              onCancelFolderRename={onCancelFolderRename}
            />
          ))}
        </div>
      )}
    </>
  )
}

// ---- Main Component ----

export function FileTree() {
  const { fileTree, currentFilePath, isLoading, deletePath, renamePath, renameFolderPath, moveFile, convertToLocal, deleteReference, createNewFile, createNewFolder } = useApp()
  const { openFile, setCurrentFolder } = useApp()
  const { show: showContextMenu } = useContextMenu()
  const { t } = useI18n()

  // ---- Drag state (centralized) ----
  const dragSourceRef = useRef<string | null>(null)       // ref for event handlers (never read during render)
  const [dragSourcePath, setDragSourcePath] = useState<string | null>(null)  // for rendering
  const dropTargetRef = useRef<string | null>(null)        // ref for event handlers
  const [dropTarget, setDropTarget] = useState<string | null>(null)  // for visual highlight
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null)  // for ghost position
  const rootRef = useRef<HTMLDivElement>(null)

  // ---- Callbacks passed to TreeNodeItem ----
  const handleFileClick = useCallback((path: string, name: string) => {
    // Don't open if we just finished a drag
    if (dragSourceRef.current) return
    openFile(path, name)
  }, [openFile])

  const handleDirClick = useCallback((path: string) => {
    if (dragSourceRef.current) return
    setCurrentFolder(path)
  }, [setCurrentFolder])

  // ---- Centralized drag: mousedown starts it, mousemove finds target, mouseup commits ----
  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    // mousedown: start dragging a file (left button only)
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      const el = (e.target as HTMLElement).closest('[data-path]') as HTMLElement | null
      if (!el) return
      const path = el.getAttribute('data-path')
      const isDir = el.getAttribute('data-is-dir') === 'true'
      if (!path || isDir) return
      dragSourceRef.current = path
      setDragSourcePath(path)
      setDragPos({ x: e.clientX, y: e.clientY })
    }

    // mousemove: update ghost position AND find target directory under cursor
    const handleMouseMove = (e: MouseEvent) => {
      if (!dragSourceRef.current) return
      setDragPos({ x: e.clientX, y: e.clientY })

      // Find the deepest element under the cursor, then walk up to find a directory
      const el = document.elementFromPoint(e.clientX, e.clientY)
      if (!el) return

      const dirEl = (el as HTMLElement).closest('[data-is-dir="true"]') as HTMLElement | null
      if (dirEl) {
        const dirPath = dirEl.getAttribute('data-path')
        if (dirPath && dirPath !== dragSourceRef.current &&
            !dragSourceRef.current.startsWith(dirPath + '/')) {
          dropTargetRef.current = dirPath
          setDropTarget(dirPath)
          return
        }
      }

      // Check if over the root drop zone
      const rootZone = (el as HTMLElement).closest('[data-root-drop]') as HTMLElement | null
      if (rootZone) {
        dropTargetRef.current = '__root__'
        setDropTarget('__root__')
        return
      }

      // Not over any valid drop target
      dropTargetRef.current = null
      setDropTarget(null)
    }

    // mouseup: commit drop if over a valid target
    const handleMouseUp = () => {
      const source = dragSourceRef.current
      const target = dropTargetRef.current
      dragSourceRef.current = null
      setDragSourcePath(null)
      dropTargetRef.current = null
      setDropTarget(null)
      setDragPos(null)

      if (!source || !target) return

      if (target === '__root__') {
        // Drop to root
        if (source.includes('/')) {
          moveFile(source, '').catch(e => console.error('Drop to root failed:', e))
        }
      } else if (source !== target) {
        // Drop into a directory
        moveFile(source, target).catch(e => console.error('Drop to folder failed:', e))
      }
    }

    root.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      root.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [moveFile])

  const [confirmDeletePath, setConfirmDeletePath] = useState<{ path: string; name: string; isDir: boolean; isReference?: boolean } | null>(null)

  const [editingFolder, setEditingFolder] = useState<string | null>(null)
  const [editingFolderName, setEditingFolderName] = useState('')

  // ---- Context menu handler — constructs items for the unified menu ----
  const handleContextMenu = useCallback((e: React.MouseEvent, node: TreeNode, isDir: boolean) => {
    if (isDir) {
      const name = node.path.split('/').pop() || node.path
      showContextMenu([
        { label: t.fileTree.newFile, action: () => createNewFile(node.path) },
        { label: t.fileTree.newFolder, action: () => createNewFolder(node.path) },
        {
          label: t.common.rename,
          icon: <Pencil size={14} strokeWidth={2} />,
          action: () => { setEditingFolder(node.path); setEditingFolderName(name) },
        },
        {
          label: t.fileTree.deleteFolder,
          icon: <Trash2 size={14} strokeWidth={2} />,
          danger: true,
          action: () => {
            const fileCount = node.file_count ?? 0
            if (fileCount > 0) {
              alert(t.fileTree.folderNotEmpty(name, fileCount))
            } else {
              setConfirmDeletePath({ path: node.path, name, isDir: true })
            }
          },
        },
      ], e.clientX, e.clientY)
    } else if (node.is_referenced) {
      const name = node.path.split('/').pop() || node.path
      showContextMenu([
        { label: t.fileTree.convertToLocal, action: () => convertToLocal(node.path) },
        {
          label: t.fileTree.deleteReferenceLink,
          icon: <Trash2 size={14} strokeWidth={2} />,
          danger: true,
          action: () => setConfirmDeletePath({ path: node.path, name, isDir: false, isReference: true }),
        },
      ], e.clientX, e.clientY)
    } else {
      // Regular file
      const name = node.path.split('/').pop() || node.path
      const nameWithoutExt = name.endsWith('.md') ? name.slice(0, -3) : name
      showContextMenu([
        {
          label: t.common.rename,
          icon: <Pencil size={14} strokeWidth={2} />,
          action: () => {
            const newName = window.prompt(t.fileTree.promptNewName, nameWithoutExt)
            if (newName && newName !== nameWithoutExt) {
              renamePath(node.path, newName)
            }
          },
        },
        {
          label: t.common.delete,
          icon: <Trash2 size={14} strokeWidth={2} />,
          danger: true,
          action: () => setConfirmDeletePath({ path: node.path, name, isDir: false }),
        },
      ], e.clientX, e.clientY)
    }
  }, [showContextMenu, createNewFile, createNewFolder, setEditingFolder, setEditingFolderName, convertToLocal, renamePath, setConfirmDeletePath, t])

  const commitFolderRename = useCallback(() => {
    if (!editingFolder) return
    const newName = editingFolderName.trim()
    setEditingFolder(null)
    if (newName && newName !== editingFolder.split('/').pop()) {
      renameFolderPath(editingFolder, newName)
    }
  }, [editingFolder, editingFolderName, renameFolderPath])
  const cancelFolderRename = useCallback(() => {
    setEditingFolder(null)
  }, [])

  const handleConfirmDelete = useCallback(async () => {
    if (!confirmDeletePath) return
    const { path, isReference } = confirmDeletePath
    setConfirmDeletePath(null)
    if (isReference) {
      await deleteReference(path)
    } else {
      await deletePath(path)
    }
  }, [confirmDeletePath, deletePath, deleteReference])

  const isDragging = dragPos !== null && dragSourcePath !== null

  return (
    <div
      ref={rootRef}
      style={{ flex: 1, minHeight: '100%', position: 'relative' }}
      onClick={e => {
        if (e.target === e.currentTarget) {
          setCurrentFolder('')
        }
      }}
    >
      {isLoading ? (
        <div style={{ padding: 32, textAlign: 'center', fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)' }}>
          {t.common.loading}
        </div>
      ) : fileTree.length === 0 ? (
        <div style={{ padding: 32, textAlign: 'center', fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)' }}>
          {t.fileTree.empty}
          <br />
          <span style={{ fontSize: 11 }}>{t.fileTree.emptyHint}</span>
        </div>
      ) : (
      <>
      {fileTree.map((node, i) => (
        <TreeNodeItem
          key={node.path || i}
          node={node}
          depth={0}
          activePath={currentFilePath}
          dropTarget={dropTarget}
          onFileClick={handleFileClick}
          onDirClick={handleDirClick}
          onContextMenu={handleContextMenu}
          editingFolder={editingFolder}
          editingFolderName={editingFolderName}
          onEditingFolderNameChange={setEditingFolderName}
          onCommitFolderRename={commitFolderRename}
          onCancelFolderRename={cancelFolderRename}
        />
      ))}

      {/* Root drop zone — at bottom of tree, visible when dragging from a subfolder */}
      {isDragging && dragSourcePath?.includes('/') && (
        <div
          data-root-drop="true"
          style={{
            ...treeItemStyle,
            paddingLeft: 16,
            backgroundColor: dropTarget === '__root__' ? 'var(--color-accentLight)' : 'transparent',
            outline: dropTarget === '__root__' ? '2px solid var(--color-accent)' : '1px dashed var(--color-border)',
            outlineOffset: -2,
            margin: '2px 8px',
            borderRadius: tokens.radius.sm,
          }}
        >
          <FolderOpen size={16} fill="#F59E0B" style={{ flexShrink: 0 }} />
          <span style={{ flex: 1, fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)' }}>
            {t.fileTree.dropToRoot}
          </span>
        </div>
      )}

      {/* Drag ghost — semi-transparent file follows cursor */}
      {isDragging && (
        <div
          style={{
            position: 'fixed',
            left: (dragPos?.x ?? 0) + 12,
            top: (dragPos?.y ?? 0) + 12,
            zIndex: 500,
            pointerEvents: 'none',
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '4px 10px',
            background: 'var(--color-contentBg)',
            border: '1px solid var(--color-accent)',
            borderRadius: tokens.radius.md,
            boxShadow: '0 4px 12px var(--color-shadow)',
            opacity: 0.85,
            fontSize: tokens.fontSize.xs,
            color: 'var(--color-textPrimary)',
            whiteSpace: 'nowrap',
          }}
        >
          <File size={14} strokeWidth={2} style={{ color: 'var(--color-accent)', flexShrink: 0 }} />
          <span>{dragSourcePath?.split('/').pop()?.replace('.md', '') || dragSourcePath}</span>
        </div>
      )}

      </>
      )}

      {/* Delete confirmation dialog */}
      {confirmDeletePath && (
        <div onClick={() => setConfirmDeletePath(null)} style={{
          position: 'fixed', inset: 0, background: 'var(--color-overlay)', zIndex: 500,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--color-contentBg)', borderRadius: tokens.radius.xl,
            boxShadow: '0 16px 40px var(--color-shadow)',
            padding: 24, minWidth: 300, maxWidth: 400,
          }}>
            <p style={{ margin: '0 0 20px', fontSize: tokens.fontSize.sm, color: 'var(--color-textSecondary)', textAlign: 'center' }}>
              {confirmDeletePath.isReference
                ? t.fileTree.deleteReferenceConfirm(confirmDeletePath.name)
                : confirmDeletePath.isDir
                  ? t.fileTree.deleteFolderConfirm
                  : t.fileTree.deleteFileConfirm(confirmDeletePath.name)}
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button onClick={() => setConfirmDeletePath(null)} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 500, cursor: 'pointer', background: 'transparent',
                color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit',
              }}>{t.common.cancel}</button>
              <button onClick={handleConfirmDelete} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 600, cursor: 'pointer', background: 'var(--color-danger)',
                color: '#FFF', border: 'none', fontFamily: 'inherit',
              }}>{t.common.delete}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
