import type { WorkspaceInfo } from './models'
import {
  listWorkspacesCmd,
  createWorkspaceCmd,
  deleteWorkspaceCmd,
  renameWorkspaceCmd,
  getActiveWorkspaceCmd,
  setActiveWorkspaceCmd,
  getWorkspaceOrderCmd,
  saveWorkspaceOrderCmd,
} from './TauriStorageAdapter'

/** Error codes surfaced to the UI for localization. */
export const WORKSPACE_NAME_EMPTY = 'workspace-name-empty'
export const WORKSPACE_NAME_TOO_LONG = 'workspace-name-too-long'

/**
 * WorkspaceManager — manages workspace lifecycle and active workspace state.
 *
 * Each workspace is a dedicated directory under ~/.mdreader/workspaces/{name}/
 * that stores its own markdown files, tags, archives, and search index.
 */
class WorkspaceManager {
  /** List all workspaces */
  async list(): Promise<WorkspaceInfo[]> {
    return listWorkspacesCmd()
  }

  /** Create a new workspace */
  async create(name: string): Promise<WorkspaceInfo> {
    const trimmed = name.trim()
    if (!trimmed) throw new Error(WORKSPACE_NAME_EMPTY)
    if (trimmed.length > 50) throw new Error(WORKSPACE_NAME_TOO_LONG)
    return createWorkspaceCmd(trimmed)
  }

  /** Delete a workspace (irreversible) */
  async delete(name: string): Promise<void> {
    return deleteWorkspaceCmd(name)
  }

  /** Rename a workspace */
  async rename(oldName: string, newName: string): Promise<void> {
    const trimmed = newName.trim()
    if (!trimmed) throw new Error(WORKSPACE_NAME_EMPTY)
    if (trimmed.length > 50) throw new Error(WORKSPACE_NAME_TOO_LONG)
    return renameWorkspaceCmd(oldName, trimmed)
  }

  /** Get the currently active workspace (null = legacy files/) */
  async getActive(): Promise<string | null> {
    return getActiveWorkspaceCmd()
  }

  /** Switch to a workspace (null = fall back to legacy files/) */
  async setActive(name: string | null): Promise<void> {
    return setActiveWorkspaceCmd(name)
  }

  /** Get the custom display order from disk */
  async getOrder(): Promise<string[]> {
    return getWorkspaceOrderCmd()
  }

  /** Save custom display order to disk */
  async saveOrder(order: string[]): Promise<void> {
    return saveWorkspaceOrderCmd(order)
  }
}

export const workspaceManager = new WorkspaceManager()
