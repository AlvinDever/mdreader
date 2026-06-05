import { getTagsCmd, setTagsCmd, getAllTagsCmd, buildTagIndexCmd } from './TauriStorageAdapter'
import type { TagIndex } from './models'

/**
 * TagManager — manages file tags
 * Tags are stored as JSON in ~/.mdreader/meta/tags.json via Rust backend.
 */
export class TagManager {
  private tagIndex: TagIndex = {}
  private allTags: Record<string, string[]> = {}

  /** Load all tags and build reverse index */
  async initialize(): Promise<void> {
    this.allTags = await getAllTagsCmd()
    this.tagIndex = await buildTagIndexCmd()
  }

  /** Get tags for a specific file */
  async getTags(filePath: string): Promise<string[]> {
    // Check cache first
    if (filePath in this.allTags) {
      return [...this.allTags[filePath]]
    }
    const tags = await getTagsCmd(filePath)
    this.allTags[filePath] = tags
    return tags
  }

  /** Set tags for a file */
  async setTags(filePath: string, tagList: string[]): Promise<void> {
    await setTagsCmd(filePath, tagList)

    // Update local cache
    if (tagList.length === 0) {
      delete this.allTags[filePath]
    } else {
      this.allTags[filePath] = [...tagList]
    }

    // Rebuild reverse index
    this.tagIndex = await buildTagIndexCmd()
  }

  /** Add a single tag to a file */
  async addTag(filePath: string, tag: string): Promise<void> {
    const current = await this.getTags(filePath)
    if (!current.includes(tag)) {
      current.push(tag)
      await this.setTags(filePath, current)
    }
  }

  /** Remove a single tag from a file */
  async removeTag(filePath: string, tag: string): Promise<void> {
    const current = await this.getTags(filePath)
    const updated = current.filter(t => t !== tag)
    await this.setTags(filePath, updated)
  }

  /** Get all unique tag names */
  getTagNames(): string[] {
    return Object.keys(this.tagIndex).sort()
  }

  /** Get files associated with a tag */
  getFilesForTag(tag: string): string[] {
    return this.tagIndex[tag] || []
  }

  /** Search tags by name */
  searchTags(query: string): string[] {
    const lower = query.toLowerCase()
    return this.getTagNames().filter(t => t.toLowerCase().includes(lower))
  }

  /** Get the reverse tag index */
  getTagIndex(): TagIndex {
    return { ...this.tagIndex }
  }
}

/** Singleton instance */
export const tagManager = new TagManager()
