import type { VirtualFolder } from './models'

/**
 * VirtualFolderManager — manages virtual folder structure
 * Virtual folders are logical groupings of files, stored in .files.md.
 */
export class VirtualFolderManager {
  private folders: VirtualFolder[] = []

  setFolders(folders: VirtualFolder[]): void {
    this.folders = folders
  }

  getFolders(): VirtualFolder[] {
    return [...this.folders]
  }

  getRootFolders(): VirtualFolder[] {
    return this.folders.filter(f => !f.parentId).sort((a, b) => a.order - b.order)
  }

  getChildren(parentId: string): VirtualFolder[] {
    return this.folders.filter(f => f.parentId === parentId).sort((a, b) => a.order - b.order)
  }

  createFolder(name: string, parentId: string | null = null): VirtualFolder {
    const folder: VirtualFolder = {
      id: crypto.randomUUID(),
      name,
      parentId,
      order: this.folders.filter(f => f.parentId === parentId).length,
    }
    this.folders.push(folder)
    return folder
  }

  renameFolder(id: string, newName: string): void {
    const folder = this.folders.find(f => f.id === id)
    if (folder) {
      folder.name = newName
    }
  }

  deleteFolder(id: string): void {
    // Also delete all child folders
    const toDelete = new Set<string>([id])
    const children = this.folders.filter(f => f.parentId === id)
    for (const child of children) {
      toDelete.add(child.id)
    }
    this.folders = this.folders.filter(f => !toDelete.has(f.id))
  }

  /**
   * Build a hierarchical tree combining virtual folders and physical files.
   */
  buildTree(
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _virtualFolders: VirtualFolder[],
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _fileNodes: { name: string; path: string }[],
  ): TreeNode[] {
    // Implementation for Phase 3 (UI integration)
    return []
  }
}

interface TreeNode {
  name: string
  path: string
  is_dir: boolean
  is_virtual: boolean
  children: TreeNode[]
}
