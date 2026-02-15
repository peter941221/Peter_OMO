/**
 * OMO 使用情况日志记录器
 * 记录工具调用、代理编排、模型切换、错误等信息
 * 用于后续优化和调试
 */

import { existsSync, appendFileSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { log } from "./logger"
import type { UsageLoggingConfig } from "../config/schema/usage-logging"

type LogEntry = {
  timestamp: string
  type: "tool_call" | "agent_delegation" | "model_switch" | "task_execution" | "error" | "session" | "file_change"
  sessionID: string
  data: Record<string, unknown>
}

type ToolCallLog = {
  tool: string
  args: Record<string, unknown>
  result?: unknown
  duration: number
  success: boolean
  error?: string
}

type AgentDelegationLog = {
  fromAgent: string
  toAgent: string
  task: string
  category?: string
  model: string
  mode: "foreground" | "background"
  sessionID?: string
}

type ModelSwitchLog = {
  fromModel: string
  toModel: string
  reason: "fallback" | "error" | "manual" | "optimization"
  agent: string
}

type TaskExecutionLog = {
  taskID: string
  taskType: "background" | "foreground" | "subagent"
  status: "pending" | "running" | "completed" | "failed" | "cancelled"
  duration: number
  agent: string
  error?: string
}

type ErrorLog = {
  errorType: string
  message: string
  stack?: string
  context: Record<string, unknown>
  sessionID?: string
}

type SessionLog = {
  event: "created" | "updated" | "deleted" | "recovered"
  duration?: number
  messageCount: number
  toolCallCount: number
}

type FileChangeLog = {
  action: "create" | "edit" | "delete"
  path: string
  lines?: number
  success: boolean
  error?: string
}

class OmoUsageLogger {
  private logFilePath: string
  private enabled: boolean
  private buffer: LogEntry[] = []
  private flushInterval?: ReturnType<typeof setInterval>
  private config: UsageLoggingConfig

  // 开关控制
  private logToolCalls: boolean
  private logAgentDelegations: boolean
  private logModelSwitches: boolean
  private logTaskExecutions: boolean
  private logErrors: boolean
  private logSessions: boolean
  private logFileChanges: boolean
  private maxBufferSize: number

  constructor(options: { 
    logFilePath?: string; 
    enabled?: boolean;
    config?: UsageLoggingConfig;
    directory?: string;
  } = {}) {
    // 默认配置
    this.config = options.config || {}
    this._directory = options.directory || process.cwd()
    
    // 日志文件路径
    this.logFilePath = options.logFilePath || 
      this.config.log_file_path || 
      join(this._directory, "omo-usage.log")
    
    // 主开关
    this.enabled = options.enabled !== false && this.config.enabled !== false
    
    // 各类日志开关
    this.logToolCalls = this.config.log_tool_calls !== false
    this.logAgentDelegations = this.config.log_agent_delegations !== false
    this.logModelSwitches = this.config.log_model_switches !== false
    this.logTaskExecutions = this.config.log_task_executions !== false
    this.logErrors = this.config.log_errors !== false
    this.logSessions = this.config.log_sessions !== false
    this.logFileChanges = this.config.log_file_changes !== false
    
    // 缓冲区大小
    this.maxBufferSize = this.config.max_buffer_size || 100

    if (this.enabled) {
      this.startFlushInterval()
      log("[omo-usage-logger] Initialized", { 
        logFilePath: this.logFilePath,
        enabled: this.enabled 
      })
    }
  }

  private _directory: string = process.cwd()

  private get directory(): string {
    return this._directory || process.cwd()
  }

  setDirectory(dir: string) {
    this._directory = dir
    if (!this.config.log_file_path) {
      this.logFilePath = join(dir, "omo-usage.log")
    }
  }

  private startFlushInterval(): void {
    const interval = this.config.flush_interval_ms || 30000
    this.flushInterval = setInterval(() => {
      this.flush()
    }, interval)
  }

  private formatTimestamp(): string {
    return new Date().toISOString()
  }

  private createEntry(type: LogEntry["type"], sessionID: string, data: Record<string, unknown>): LogEntry | null {
    if (!this.enabled) return null
    
    // 检查该类型是否启用
    switch (type) {
      case "tool_call": if (!this.logToolCalls) return null; break
      case "agent_delegation": if (!this.logAgentDelegations) return null; break
      case "model_switch": if (!this.logModelSwitches) return null; break
      case "task_execution": if (!this.logTaskExecutions) return null; break
      case "error": if (!this.logErrors) return null; break
      case "session": if (!this.logSessions) return null; break
      case "file_change": if (!this.logFileChanges) return null; break
    }

    return {
      timestamp: this.formatTimestamp(),
      type,
      sessionID,
      data,
    }
  }

  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return

    const entries = [...this.buffer]
    this.buffer = []

    const logLines = entries.map((entry) => JSON.stringify(entry)).join("\n")

    try {
      appendFileSync(this.logFilePath, logLines + "\n")
    } catch (error) {
      console.error("[omo-usage-logger] Failed to write log:", error)
    }
  }

  private addEntry(entry: LogEntry | null): void {
    if (!entry) return
    
    this.buffer.push(entry)

    // 如果缓冲区太大，立即刷新
    if (this.buffer.length >= this.maxBufferSize) {
      this.flush()
    }
  }

  // 记录工具调用
  logToolCall(sessionID: string, toolCall: ToolCallLog): void {
    const entry = this.createEntry("tool_call", sessionID, {
      tool: toolCall.tool,
      args: this.sanitizeArgs(toolCall.args),
      duration: toolCall.duration,
      success: toolCall.success,
      error: toolCall.error,
    })
    this.addEntry(entry)
  }

  // 记录代理编排
  logAgentDelegation(sessionID: string, delegation: AgentDelegationLog): void {
    const entry = this.createEntry("agent_delegation", sessionID, {
      fromAgent: delegation.fromAgent,
      toAgent: delegation.toAgent,
      task: delegation.task,
      category: delegation.category,
      model: delegation.model,
      mode: delegation.mode,
      subagentSessionID: delegation.sessionID,
    })
    this.addEntry(entry)
  }

  // 记录模型切换
  logModelSwitch(sessionID: string, modelSwitch: ModelSwitchLog): void {
    const entry = this.createEntry("model_switch", sessionID, {
      fromModel: modelSwitch.fromModel,
      toModel: modelSwitch.toModel,
      reason: modelSwitch.reason,
      agent: modelSwitch.agent,
    })
    this.addEntry(entry)
  }

  // 记录任务执行
  logTaskExecution(sessionID: string, taskExecution: TaskExecutionLog): void {
    const entry = this.createEntry("task_execution", sessionID, {
      taskID: taskExecution.taskID,
      taskType: taskExecution.taskType,
      status: taskExecution.status,
      duration: taskExecution.duration,
      agent: taskExecution.agent,
      error: taskExecution.error,
    })
    this.addEntry(entry)
  }

  // 记录错误
  logError(sessionID: string, error: ErrorLog): void {
    const entry = this.createEntry("error", sessionID, {
      errorType: error.errorType,
      message: error.message,
      stack: error.stack,
      context: error.context,
      sessionID: error.sessionID,
    })
    this.addEntry(entry)

    // 错误立即刷新
    this.flush()
  }

  // 记录会话事件
  logSession(sessionID: string, sessionEvent: SessionLog): void {
    const entry = this.createEntry("session", sessionID, {
      event: sessionEvent.event,
      duration: sessionEvent.duration,
      messageCount: sessionEvent.messageCount,
      toolCallCount: sessionEvent.toolCallCount,
    })
    this.addEntry(entry)
  }

  // 记录文件变更
  logFileChange(sessionID: string, fileChange: FileChangeLog): void {
    const entry = this.createEntry("file_change", sessionID, {
      action: fileChange.action,
      path: fileChange.path,
      lines: fileChange.lines,
      success: fileChange.success,
      error: fileChange.error,
    })
    this.addEntry(entry)
  }

  // 清理敏感参数
  private sanitizeArgs(args: Record<string, unknown>): Record<string, unknown> {
    const sanitized = { ...args }
    const sensitiveKeys = ['password', 'token', 'secret', 'api_key', 'apikey', 'authorization']
    
    for (const key of Object.keys(sanitized)) {
      const lowerKey = key.toLowerCase()
      if (sensitiveKeys.some(sk => lowerKey.includes(sk))) {
        sanitized[key] = "[REDACTED]"
      }
    }
    
    return sanitized
  }

  // 获取日志统计
  getStats(): {
    totalCalls: number
    toolCalls: number
    agentDelegations: number
    modelSwitches: number
    taskExecutions: number
    errors: number
    sessions: number
    fileChanges: number
  } {
    const stats = {
      totalCalls: 0,
      toolCalls: 0,
      agentDelegations: 0,
      modelSwitches: 0,
      taskExecutions: 0,
      errors: 0,
      sessions: 0,
      fileChanges: 0,
    }

    if (!existsSync(this.logFilePath)) {
      return stats
    }

    try {
      const content = readFileSync(this.logFilePath, "utf-8")
      const lines = content.split("\n").filter((line) => line.trim())

      stats.totalCalls = lines.length

      for (const line of lines) {
        try {
          const entry = JSON.parse(line) as LogEntry
          switch (entry.type) {
            case "tool_call":
              stats.toolCalls++
              break
            case "agent_delegation":
              stats.agentDelegations++
              break
            case "model_switch":
              stats.modelSwitches++
              break
            case "task_execution":
              stats.taskExecutions++
              break
            case "error":
              stats.errors++
              break
            case "session":
              stats.sessions++
              break
            case "file_change":
              stats.fileChanges++
              break
          }
        } catch {
          // 忽略解析错误的行
        }
      }
    } catch {
      // 忽略读取错误
    }

    return stats
  }

  // 获取最近的日志
  getRecentLogs(count: number = 100): LogEntry[] {
    const logs: LogEntry[] = []

    if (!existsSync(this.logFilePath)) {
      return logs
    }

    try {
      const content = readFileSync(this.logFilePath, "utf-8")
      const lines = content.split("\n").filter((line) => line.trim())

      // 获取最近的 count 行
      const recentLines = lines.slice(-count)

      for (const line of recentLines) {
        try {
          const entry = JSON.parse(line) as LogEntry
          logs.push(entry)
        } catch {
          // 忽略解析错误的行
        }
      }
    } catch {
      // 忽略读取错误
    }

    return logs
  }

  // 按类型获取日志
  getLogsByType(type: LogEntry["type"], count: number = 100): LogEntry[] {
    const logs: LogEntry[] = []

    if (!existsSync(this.logFilePath)) {
      return logs
    }

    try {
      const content = readFileSync(this.logFilePath, "utf-8")
      const lines = content.split("\n").filter((line) => line.trim())

      // 从后往前扫描
      for (let i = lines.length - 1; i >= 0 && logs.length < count; i--) {
        try {
          const entry = JSON.parse(lines[i]) as LogEntry
          if (entry.type === type) {
            logs.push(entry)
          }
        } catch {
          // 忽略解析错误的行
        }
      }
    } catch {
      // 忽略读取错误
    }

    return logs
  }

  // 获取错误日志
  getErrorLogs(count: number = 100): LogEntry[] {
    return this.getLogsByType("error", count)
  }

  // 清空日志
  clear(): void {
    try {
      if (existsSync(this.logFilePath)) {
        // 只保留最后 1000 行
        const content = readFileSync(this.logFilePath, "utf-8")
        const lines = content.split("\n").filter((line) => line.trim())
        const recentLines = lines.slice(-1000)

        appendFileSync(this.logFilePath, recentLines.join("\n") + "\n")
      }
    } catch {
      // 忽略错误
    }
  }

  // 关闭日志记录器
  close(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval)
    }
    this.flush()
  }

  // 更新配置
  updateConfig(config: UsageLoggingConfig): void {
    this.config = { ...this.config, ...config }
    
    // 更新各类开关
    if (config.log_tool_calls !== undefined) this.logToolCalls = config.log_tool_calls
    if (config.log_agent_delegations !== undefined) this.logAgentDelegations = config.log_agent_delegations
    if (config.log_model_switches !== undefined) this.logModelSwitches = config.log_model_switches
    if (config.log_task_executions !== undefined) this.logTaskExecutions = config.log_task_executions
    if (config.log_errors !== undefined) this.logErrors = config.log_errors
    if (config.log_sessions !== undefined) this.logSessions = config.log_sessions
    if (config.log_file_changes !== undefined) this.logFileChanges = config.log_file_changes
    if (config.max_buffer_size !== undefined) this.maxBufferSize = config.max_buffer_size
    
    log("[omo-usage-logger] Config updated", { config: this.config })
  }

  // 获取配置
  getConfig(): UsageLoggingConfig {
    return this.config
  }

  // 获取日志文件路径
  getLogFilePath(): string {
    return this.logFilePath
  }

  // 检查是否启用
  isEnabled(): boolean {
    return this.enabled
  }
}

// 单例实例
let loggerInstance: OmoUsageLogger | null = null

export function getUsageLogger(): OmoUsageLogger {
  if (!loggerInstance) {
    loggerInstance = new OmoUsageLogger()
  }
  return loggerInstance
}

export function createUsageLogger(options: { 
  logFilePath?: string; 
  enabled?: boolean;
  config?: UsageLoggingConfig;
  directory?: string;
} = {}): OmoUsageLogger {
  return new OmoUsageLogger(options)
}

// 重新初始化（用于测试或配置变更）
export function reinitUsageLogger(options: { 
  logFilePath?: string; 
  enabled?: boolean;
  config?: UsageLoggingConfig;
  directory?: string;
} = {}): OmoUsageLogger {
  if (loggerInstance) {
    loggerInstance.close()
  }
  loggerInstance = new OmoUsageLogger(options)
  return loggerInstance
}

export type {
  ToolCallLog,
  AgentDelegationLog,
  ModelSwitchLog,
  TaskExecutionLog,
  ErrorLog,
  SessionLog,
  FileChangeLog,
  LogEntry,
}
