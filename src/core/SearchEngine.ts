import MiniSearch from 'minisearch'
import { buildSearchIndexCmd } from './TauriStorageAdapter'
import type { SearchResultItem } from './models'

interface IndexedFile {
  id: string
  name: string
  path: string
  content: string
}

/**
 * SearchEngine — MiniSearch-based full-text search
 *
 * Architecture: Rust walks the filesystem and returns file entries with content previews.
 * Frontend builds a MiniSearch index in-memory for fast local search (no IPC latency).
 */
export class SearchEngine {
  private miniSearch: MiniSearch | null = null
  private files: IndexedFile[] = []

  /**
   * Build the search index from all .md files in the app directory.
   * Called on app startup and after file changes.
   */
  async rebuildIndex(): Promise<void> {
    const entries = await buildSearchIndexCmd()

    this.files = entries.map((entry) => ({
      id: entry.path,
      name: entry.name,
      path: entry.path,
      content: entry.content_preview,
    }))

    this.miniSearch = new MiniSearch({
      fields: ['name', 'content'],
      storeFields: ['name', 'path'],
      searchOptions: {
        boost: { name: 3 },
        fuzzy: 0.2,
        prefix: true,
      },
    })

    this.miniSearch.addAll(this.files)
  }

  /**
   * Search files with multi-keyword AND logic.
   * Debounce should be handled at the UI layer.
   */
  search(query: string): SearchResultItem[] {
    if (!this.miniSearch || !query.trim()) {
      return []
    }

    // If index is empty, try rebuilding
    if (this.files.length === 0) {
      console.warn('SearchEngine: index is empty, search may return no results')
      return []
    }

    const keywords = query.trim().split(/\s+/).filter(Boolean)

    try {
      // Use MiniSearch with AND logic
      const results = this.miniSearch.search(query, {
        combineWith: 'AND',
      })

      return results.map(r => {
        const file = this.files.find(f => f.id === r.id)
        const snippet = this.generateSnippet(file?.content || '', keywords)
        const matchedInFilename = keywords.some(kw =>
          (r.name || '').toLowerCase().includes(kw.toLowerCase())
        )

        return {
          name: r.name || r.path.split('/').pop() || '',
          path: r.path,
          score: r.score,
          snippet,
          matched_in_filename: matchedInFilename,
        }
      })
    } catch (e) {
      console.error('SearchEngine: search failed', e)
      return []
    }
  }

  /**
   * Add or update a single file in the index.
   */
  updateFile(id: string, name: string, path: string, content: string): void {
    if (!this.miniSearch) return

    // Remove existing (safe: ignore if not in index)
    try { this.miniSearch.remove({ id }) } catch { /* not in index yet */ }

    // Add updated
    const doc: IndexedFile = { id, name, path, content }
    this.miniSearch.add(doc)

    // Update local cache
    const idx = this.files.findIndex(f => f.id === id)
    if (idx >= 0) {
      this.files[idx] = doc
    } else {
      this.files.push(doc)
    }
  }

  /**
   * Remove a file from the index.
   */
  removeFile(id: string): void {
    if (!this.miniSearch) return
    try { this.miniSearch.remove({ id }) } catch { /* not in index */ }
    this.files = this.files.filter(f => f.id !== id)
  }

  getFileCount(): number {
    return this.files.length
  }

  private generateSnippet(content: string, keywords: string[]): string {
    const lower = content.toLowerCase()
    let bestPos = content.length

    for (const kw of keywords) {
      const pos = lower.indexOf(kw.toLowerCase())
      if (pos !== -1 && pos < bestPos) {
        bestPos = pos
      }
    }

    if (bestPos >= content.length) bestPos = 0

    const start = Math.max(0, bestPos - 30)
    const end = Math.min(content.length, bestPos + 80)
    return (start > 0 ? '...' : '') + content.slice(start, end) + (end < content.length ? '...' : '')
  }
}

/** Singleton instance */
export const searchEngine = new SearchEngine()
