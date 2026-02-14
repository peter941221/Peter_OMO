/**
 * Extracted interface definitions from manager.ts
 * These interfaces define the core data structures for background agent management
 */

export interface MessagePartInfo {
  sessionID?: string
  type?: string
  tool?: string
}

export interface EventProperties {
  sessionID?: string
  info?: { id?: string }
  [key: string]: unknown
}

export interface Event {
  type: string
  properties?: EventProperties
}

export interface Todo {
  content: string
  status: string
  priority: string
  id: string
}

export interface QueueItem {
  task: unknown
  input: unknown
}