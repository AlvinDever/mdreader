import { listDirectory, createFileCmd, createDirCmd, deleteFileCmd, renameFileCmd, readFile, writeFile, fileExistsCmd } from './TauriStorageAdapter'
import type { FileInfo, TreeNode, ReferenceCheckResult } from './models'

export class FileManager {
  /**
   * List files in a directory and return as tree nodes.
   */
  async listDirectoryNodes(dirPath: string = ''): Promise<TreeNode[]> {
    const files = await listDirectory(dirPath)
    return files.map((f: FileInfo) => ({
      name: f.name,
      path: f.path,
      is_dir: f.is_dir,
      is_virtual: false,
      children: [],
      file_count: undefined,
      expanded: false,
      is_referenced: f.is_referenced ?? false,
      is_referenced_updated: false,
      is_referenced_missing: false,
    }))
  }

  /**
   * Build a full file tree by recursively expanding directories.
   * Limit depth to prevent performance issues.
   */
  async buildFileTree(dirPath: string = '', depth: number = 0): Promise<TreeNode[]> {
    if (depth > 5) return [] // safety limit
    const nodes = await this.listDirectoryNodes(dirPath)

    // Only expand directories on first level by default
    for (const node of nodes) {
      if (node.is_dir && depth < 2) {
        node.children = await this.buildFileTree(node.path, depth + 1)
        node.file_count = this.countFiles(node)
      }
    }

    return nodes
  }

  private countFiles(node: TreeNode): number {
    let count = 0
    for (const child of node.children) {
      if (child.is_dir) {
        count += this.countFiles(child)
      } else {
        count += 1
      }
    }
    return count
  }

  async createFile(filePath: string): Promise<void> {
    await createFileCmd(filePath)
  }

  async createDir(dirPath: string): Promise<void> {
    await createDirCmd(dirPath)
  }

  async deleteFile(filePath: string): Promise<void> {
    await deleteFileCmd(filePath)
  }

  async rename(oldPath: string, newPath: string): Promise<void> {
    await renameFileCmd(oldPath, newPath)
  }

  async readFile(filePath: string): Promise<string> {
    return readFile(filePath)
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    return writeFile(filePath, content)
  }

  async fileExists(filePath: string): Promise<boolean> {
    return fileExistsCmd(filePath)
  }
}

/**
 * Merge reference check results into the tree node structure.
 * Pure function — returns a new tree array so React detects the change.
 */
export function mergeReferenceStatus(
  tree: TreeNode[],
  checks: ReferenceCheckResult[]
): TreeNode[] {
  const map = new Map(checks.map(c => [c.path, c]))

  function walk(nodes: TreeNode[]): TreeNode[] {
    let changed = false
    const result = nodes.map(n => {
      let updated = n
      if (n.is_referenced) {
        const status = map.get(n.path)
        const isUpdated = status?.is_updated ?? false
        const isMissing = status?.is_missing ?? false
        if (n.is_referenced_updated !== isUpdated || n.is_referenced_missing !== isMissing) {
          updated = { ...n, is_referenced_updated: isUpdated, is_referenced_missing: isMissing }
          changed = true
        }
      }
      if (n.children && n.children.length > 0) {
        const newChildren = walk(n.children)
        if (newChildren !== n.children) {
          updated = updated === n ? { ...n } : updated
          updated.children = newChildren
          changed = true
        }
      }
      return updated
    })
    return changed ? result : nodes
  }

  return walk(tree)
}
