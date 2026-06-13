import { useState, useRef, useEffect, useCallback } from 'react'
import type { TreeNode } from '../core/models'
import { useApp } from '../context/AppContext'
import { tokens } from '../styles/tokens'

// ---- SVG Icons ----

const ChevronRight = ({ collapsed }: { collapsed: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14"
    style={{ transform: collapsed ? 'rotate(-90deg)' : 'rotate(0deg)', transition: 'transform 150ms ease', flexShrink: 0, color: 'var(--color-textTertiary)' }}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
)

const FolderIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" style={{ color: '#F59E0B', flexShrink: 0 }}>
    <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
  </svg>
)

const FileIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"
    style={{ color: 'var(--color-accent)', flexShrink: 0 }}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
)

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

interface ContextMenuState {
  x: number
  y: number
  path: string
  isDir: boolean
  isReferenced: boolean
  isReferencedMissing: boolean
  fileCount?: number
}

// ---- Tree Node Props ----

interface TreeNodeItemProps {
  node: TreeNode
  depth: number
  activePath: string | null
  dragSourceRef: React.RefObject<string | null>
  setDragSourcePath: (path: string | null) => void
  dropTarget: string | null
  setDropTarget: (path: string | null) => void
  onFileDrop: (sourcePath: string, targetDir: string) => void
  onConvertToLocal: (path: string) => void
  onDeleteReference: (path: string) => void
}

// ---- Tree Node Component ----

function TreeNodeItem({ node, depth, activePath, dragSourceRef, setDragSourcePath, dropTarget, setDropTarget, onFileDrop, onConvertToLocal, onDeleteReference }: TreeNodeItemProps) {
  const { openFile, currentFolder, setCurrentFolder } = useApp()
  const hasChildren = node.children && node.children.length > 0
  const isDir = node.is_dir || hasChildren

  const shouldAutoExpand = isDir && currentFolder &&
    (currentFolder === node.path || currentFolder.startsWith(node.path + '/'))
  const [expanded, setExpanded] = useState((node.expanded ?? false) || shouldAutoExpand)

  const isActive = node.path === activePath
  const isFolderActive = isDir && node.path === currentFolder
  const isDropTarget = dropTarget === node.path

  const paddingLeft = 16 + depth * 20

  // ---- Mouse-based drag handlers ----

  const handleMouseDown = () => {
    if (node.is_referenced) return
    if (!isDir) {
      // Start dragging a file — record source path
      dragSourceRef.current = node.path
      setDragSourcePath(node.path)
    }
  }

  const handleMouseEnter = () => {
    if (isDir && dragSourceRef.current && dragSourceRef.current !== node.path) {
      // Don't allow dropping into self or child (would create cycle)
      if (!dragSourceRef.current.startsWith(node.path + '/')) {
        setDropTarget(node.path)
      }
    }
  }

  const handleMouseUp = () => {
    if (isDir && dragSourceRef.current && dropTarget === node.path) {
      const source = dragSourceRef.current
      dragSourceRef.current = null
      setDragSourcePath(null)
      setDropTarget(null)
      if (source && source !== node.path) {
        onFileDrop(source, node.path)
      }
      return
    }
    // If we're on a non-drop-target, cancel drag
    if (dragSourceRef.current && !isDir) {
      dragSourceRef.current = null
      setDragSourcePath(null)
      setDropTarget(null)
    }
  }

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
        style={{
          ...treeItemStyle,
          paddingLeft,
          backgroundColor: bgColor,
          outline: isDropTarget ? '2px solid var(--color-accent)' : 'none',
          outlineOffset: -2,
        }}
        onClick={() => {
          // Don't handle click if we just finished a drag
          if (dragSourceRef.current) return
          if (isDir) {
            setCurrentFolder(node.path)
            setExpanded(!expanded)
          } else {
            openFile(node.path, node.name)
          }
        }}
        onContextMenu={e => {
          if (isDir || node.is_referenced) {
            e.preventDefault()
            window.dispatchEvent(new CustomEvent('filetree-contextmenu', {
              detail: {
                x: e.clientX, y: e.clientY, path: node.path,
                isDir: isDir,
                isReferenced: node.is_referenced ?? false,
                isReferencedMissing: node.is_referenced_missing ?? false,
                fileCount: node.file_count ?? 0,
              }
            }))
          }
        }}
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
        onMouseUp={handleMouseUp}
        onMouseMove={e => {
          // Check if drag was cancelled (mouse up outside tree)
          if (dragSourceRef.current && !e.buttons) {
            dragSourceRef.current = null
            setDragSourcePath(null)
            setDropTarget(null)
          }
        }}
      >
        {isDir && <ChevronRight collapsed={!expanded} />}
        {!isDir && <span style={{ width: 14, flexShrink: 0 }} />}
        {node.is_dir ? <FolderIcon /> : (isReferenced ? (
          <span style={{ fontSize: 14, flexShrink: 0 }}>{isReferencedMissing ? '⚠️' : '🔗'}</span>
        ) : (
          <FileIcon />
        ))}
        <span style={{
          flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
          textDecoration: isReferencedMissing ? 'line-through' : 'none',
          borderBottom: isReferenced ? '1.5px dotted rgba(59, 130, 246, 0.5)' : 'none',
        }}>
          {node.name}
        </span>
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
              dragSourceRef={dragSourceRef}
              setDragSourcePath={setDragSourcePath}
              dropTarget={dropTarget}
              setDropTarget={setDropTarget}
              onFileDrop={onFileDrop}
              onConvertToLocal={onConvertToLocal}
              onDeleteReference={onDeleteReference}
            />
          ))}
        </div>
      )}
    </>
  )
}

// ---- Main Component ----

export function FileTree() {
  const { fileTree, currentFilePath, isLoading, deletePath, moveFile, convertToLocal, deleteReference } = useApp()
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)

  // Mouse-based drag state (shared across all tree nodes)
  const dragSourceRef = useRef<string | null>(null)
  const [dragSourcePath, setDragSourcePath] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null)

  // Listen for context menu events from TreeNodeItem
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as ContextMenuState
      setContextMenu(detail)
    }
    window.addEventListener('filetree-contextmenu', handler)
    return () => window.removeEventListener('filetree-contextmenu', handler)
  }, [])

  // Global mouse tracking during drag + cleanup on mouseup
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (dragSourceRef.current) {
        setDragPos({ x: e.clientX, y: e.clientY })
      }
    }
    const handleGlobalMouseUp = () => {
      if (dragSourceRef.current) {
        dragSourceRef.current = null
        setDragSourcePath(null)
        setDropTarget(null)
        setDragPos(null)
      }
    }
    document.addEventListener('mousemove', handleGlobalMouseMove)
    document.addEventListener('mouseup', handleGlobalMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove)
      document.removeEventListener('mouseup', handleGlobalMouseUp)
    }
  }, [])

  const handleFileDrop = useCallback(async (sourcePath: string, targetDir: string) => {
    await moveFile(sourcePath, targetDir)
  }, [moveFile])

  const [confirmDeletePath, setConfirmDeletePath] = useState<{ path: string; name: string } | null>(null)

  const handleConfirmDelete = useCallback(async () => {
    if (!confirmDeletePath) return
    const { path } = confirmDeletePath
    setConfirmDeletePath(null)
    await deletePath(path)
  }, [confirmDeletePath, deletePath])

  if (isLoading) {
    return (
      <div style={{ padding: 32, textAlign: 'center', fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)' }}>
        加载中...
      </div>
    )
  }

  if (fileTree.length === 0) {
    return (
      <div style={{ padding: 32, textAlign: 'center', fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)' }}>
        暂无文件
        <br />
        <span style={{ fontSize: 11 }}>点击 + 新建第一个 Markdown 文件</span>
      </div>
    )
  }

  const isDragging = dragSourcePath !== null

  return (
    <div
      style={{ flex: 1, minHeight: '100%' }}
      onMouseUp={() => {
        // Drop on root (empty space) — only if no folder is the current drop target
        if (dragSourceRef.current && !dropTarget) {
          const source = dragSourceRef.current
          dragSourceRef.current = null
          setDragSourcePath(null)
          setDropTarget(null)
          // Don't move if file is already at root
          if (source && source.includes('/')) {
            handleFileDrop(source, '')
          }
        }
      }}
    >
      {/* Root drop zone — visible when dragging a file from a subfolder */}
      {isDragging && dragSourcePath?.includes('/') && (
        <div
          style={{
            ...treeItemStyle,
            paddingLeft: 16,
            backgroundColor: dropTarget === '__root__' ? 'var(--color-accentLight)' : 'transparent',
            outline: dropTarget === '__root__' ? '2px solid var(--color-accent)' : '1px dashed var(--color-border)',
            outlineOffset: -2,
            margin: '2px 8px',
            borderRadius: tokens.radius.sm,
          }}
          onMouseEnter={() => {
            if (dragSourceRef.current && !dragSourceRef.current.includes('/')) return // already at root
            setDropTarget('__root__')
          }}
          onMouseUp={() => {
            if (dragSourceRef.current && dropTarget === '__root__') {
              const source = dragSourceRef.current
              dragSourceRef.current = null
              setDragSourcePath(null)
              setDropTarget(null)
              if (source && source.includes('/')) {
                handleFileDrop(source, '')
              }
            }
          }}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" style={{ color: '#F59E0B', flexShrink: 0 }}>
            <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
          </svg>
          <span style={{ flex: 1, fontSize: tokens.fontSize.xs, color: 'var(--color-textTertiary)' }}>
            拖到此处移至根目录
          </span>
        </div>
      )}

      {fileTree.map((node, i) => (
        <TreeNodeItem
          key={node.path || i}
          node={node}
          depth={0}
          activePath={currentFilePath}
          dragSourceRef={dragSourceRef}
          setDragSourcePath={setDragSourcePath}
          dropTarget={dropTarget}
          setDropTarget={setDropTarget}
          onFileDrop={handleFileDrop}
          onConvertToLocal={convertToLocal}
          onDeleteReference={deleteReference}
        />
      ))}

      {/* Drag ghost — semi-transparent file follows cursor */}
      {dragSourcePath && dragPos && (
        <div
          style={{
            position: 'fixed',
            left: dragPos.x + 12,
            top: dragPos.y + 12,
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
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14"
            style={{ color: 'var(--color-accent)', flexShrink: 0 }}>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          <span>{dragSourcePath?.split('/').pop()?.replace('.md', '') || dragSourcePath}</span>
        </div>
      )}

      {/* Context Menu — backdrop catches clicks to close */}
      {contextMenu && (
        <div
          onClick={() => setContextMenu(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 399 }}
        >
          <div
            style={{
              position: 'fixed',
              left: contextMenu.x,
              top: contextMenu.y,
              zIndex: 400,
              background: 'var(--color-contentBg)',
              border: '1px solid var(--color-border)',
              borderRadius: tokens.radius.md,
              boxShadow: '0 4px 16px var(--color-shadow)',
              padding: 4,
              minWidth: 160,
            }}
            onClick={e => e.stopPropagation()}
          >
            {contextMenu.isDir ? (
              <>
                <button onClick={() => {
                  const name = contextMenu.path.split('/').pop() || contextMenu.path
                  setContextMenu(null)
                  window.dispatchEvent(new CustomEvent('filetree-create-file', { detail: { parentPath: contextMenu.path } }))
                }} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  width: '100%', padding: '8px 12px',
                  borderRadius: tokens.radius.sm,
                  fontSize: tokens.fontSize.sm,
                  color: 'var(--color-textPrimary)',
                  cursor: 'pointer',
                  background: 'none', border: 'none', fontFamily: 'inherit',
                  textAlign: 'left' as const,
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-sidebarHover)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
                >新建文件</button>
                <button onClick={() => {
                  setContextMenu(null)
                  window.dispatchEvent(new CustomEvent('filetree-create-folder', { detail: { parentPath: contextMenu.path } }))
                }} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  width: '100%', padding: '8px 12px',
                  borderRadius: tokens.radius.sm,
                  fontSize: tokens.fontSize.sm,
                  color: 'var(--color-textPrimary)',
                  cursor: 'pointer',
                  background: 'none', border: 'none', fontFamily: 'inherit',
                  textAlign: 'left' as const,
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-sidebarHover)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
                >新建文件夹</button>
                <button onClick={() => {
                  const { path } = contextMenu
                  const name = path.split('/').pop() || path
                  const fileCount = contextMenu.fileCount ?? 0
                  setContextMenu(null)
                  if (fileCount > 0) {
                    alert(`文件夹 "${name}" 不为空（包含 ${fileCount} 个文件），无法删除。\n请先清空文件夹内的文件后再试。`)
                  } else {
                    setConfirmDeletePath({ path, name })
                  }
                }} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  width: '100%', padding: '8px 12px',
                  borderRadius: tokens.radius.sm,
                  fontSize: tokens.fontSize.sm,
                  color: 'var(--color-danger)',
                  cursor: 'pointer',
                  background: 'none', border: 'none', fontFamily: 'inherit',
                  textAlign: 'left' as const,
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-sidebarHover)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
                >🗑 删除文件夹</button>
              </>
            ) : contextMenu.isReferenced ? (
              <>
                <button onClick={() => { convertToLocal(contextMenu.path); setContextMenu(null) }} style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  width: '100%', padding: '8px 12px',
                  borderRadius: tokens.radius.sm,
                  fontSize: tokens.fontSize.sm,
                  color: 'var(--color-textPrimary)',
                  cursor: 'pointer',
                  background: 'none', border: 'none', fontFamily: 'inherit',
                  textAlign: 'left' as const,
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-sidebarHover)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
                >转为本地文件</button>
                {contextMenu.isReferencedMissing && (
                  <button onClick={() => { deleteReference(contextMenu.path); setContextMenu(null) }} style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    width: '100%', padding: '8px 12px',
                    borderRadius: tokens.radius.sm,
                    fontSize: tokens.fontSize.sm,
                    color: 'var(--color-danger)',
                    cursor: 'pointer',
                    background: 'none', border: 'none', fontFamily: 'inherit',
                    textAlign: 'left' as const,
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'var(--color-sidebarHover)' }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'none' }}
                  >删除引用</button>
                )}
              </>
            ) : null}
          </div>
        </div>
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
              确定删除文件夹吗？
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button onClick={() => setConfirmDeletePath(null)} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 500, cursor: 'pointer', background: 'transparent',
                color: 'var(--color-textSecondary)', border: 'none', fontFamily: 'inherit',
              }}>取消</button>
              <button onClick={handleConfirmDelete} style={{
                padding: '8px 20px', borderRadius: tokens.radius.md, fontSize: tokens.fontSize.sm,
                fontWeight: 600, cursor: 'pointer', background: 'var(--color-danger)',
                color: '#FFF', border: 'none', fontFamily: 'inherit',
              }}>删除</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
