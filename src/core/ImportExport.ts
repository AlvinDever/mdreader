import { importFileCmd, fetchUrlCmd, exportZipCmd, exportHtmlCmd } from './TauriStorageAdapter'

/**
 * ImportExport — file import and export operations
 */
export class ImportExport {
  /**
   * Import a local file into the app's private directory.
   * Uses Tauri's native file dialog internally.
   */
  async importFile(sourcePath: string, targetSubdir: string = ''): Promise<string> {
    return importFileCmd(sourcePath, targetSubdir)
  }

  /**
   * Fetch a remote Markdown file via URL.
   */
  async fetchUrl(url: string, fileName: string): Promise<string> {
    return fetchUrlCmd(url, fileName)
  }

  /**
   * Export the entire files directory as a ZIP archive.
   */
  async exportZip(outputPath: string): Promise<string> {
    return exportZipCmd(outputPath)
  }

  /**
   * Export a Markdown file as a self-contained HTML document.
   */
  async exportHtml(
    filePath: string,
    outputPath: string,
    options: { embedCss?: boolean; generateToc?: boolean } = {},
  ): Promise<void> {
    return exportHtmlCmd(filePath, outputPath, {
      embedCss: options.embedCss ?? true,
      generateToc: options.generateToc ?? true,
    })
  }
}

/** Singleton instance */
export const importExport = new ImportExport()
