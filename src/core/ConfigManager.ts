import type { VirtualFolder } from './models'
import { readFile, writeFile } from './TauriStorageAdapter'

/**
 * ConfigManager — manages .files.md configuration file
 * Format compatible with files.md web version.
 *
 * .files.md structure:
 * ```
 * # folder-name
 * file1.md
 * file2.md
 *
 * ## sub-folder
 * file3.md
 * ```
 */
export class ConfigManager {
  private readonly configFileName = '.files.md'

  /**
   * Parse .files.md content into VirtualFolder array.
   */
  parseConfig(markdown: string): VirtualFolder[] {
    const folders: VirtualFolder[] = []
    const lines = markdown.split('\n')
    let currentParent: string | null = null
    let order = 0

    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue

      // Level 1 header (# ) = top-level virtual folder
      if (trimmed.startsWith('# ') && !trimmed.startsWith('## ')) {
        const name = trimmed.replace(/^# /, '').trim()
        folders.push({
          id: this.slugify(name),
          name,
          parentId: null,
          order: order++,
        })
        currentParent = this.slugify(name)
      }
      // Level 2 header (## ) = subfolder
      else if (trimmed.startsWith('## ')) {
        const name = trimmed.replace(/^## /, '').trim()
        folders.push({
          id: this.slugify(name),
          name,
          parentId: currentParent,
          order: order++,
        })
      }
      // File references are handled by VirtualFolderManager
    }

    return folders
  }

  /**
   * Serialize virtual folders back to .files.md format.
   */
  serializeConfig(folders: VirtualFolder[]): string {
    let content = ''
    const roots = folders.filter(f => !f.parentId)
    const children = (parentId: string | null) => folders.filter(f => f.parentId === parentId)

    for (const root of roots) {
      content += `# ${root.name}\n\n`
      for (const child of children(root.id)) {
        content += `## ${child.name}\n\n`
        // File entries would be managed separately
      }
    }

    return content
  }

  async loadConfig(dirPath: string): Promise<VirtualFolder[]> {
    try {
      const configPath = dirPath ? `${dirPath}/${this.configFileName}` : this.configFileName
      const content = await readFile(configPath)
      return this.parseConfig(content)
    } catch {
      return [] // No .files.md exists yet
    }
  }

  async saveConfig(dirPath: string, folders: VirtualFolder[]): Promise<void> {
    const configPath = dirPath ? `${dirPath}/${this.configFileName}` : this.configFileName
    const content = this.serializeConfig(folders)
    await writeFile(configPath, content)
  }

  private slugify(name: string): string {
    return name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
  }
}
