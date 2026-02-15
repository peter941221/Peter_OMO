import { describe, it, expect, beforeEach, afterEach } from "bun:test"
import { join } from "node:path"
import { existsSync, unlinkSync } from "node:fs"
import { createUsageLogger, getUsageLogger } from "./omo-usage-logger"

describe("omo-usage-logger", () => {
  const testLogPath = join(process.cwd(), "test-omo-usage.log")

  beforeEach(() => {
    // 清理测试日志文件
    if (existsSync(testLogPath)) {
      unlinkSync(testLogPath)
    }
  })

  afterEach(() => {
    // 清理测试日志文件
    if (existsSync(testLogPath)) {
      unlinkSync(testLogPath)
    }
  })

  describe("createUsageLogger", () => {
    it("should create a logger instance", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: true })
      expect(logger).toBeDefined()
    })

    it("should log tool calls", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: true })
      const sessionID = "test-session-1"

      logger.logToolCall(sessionID, {
        tool: "readFile",
        args: { path: "test.txt" },
        duration: 100,
        success: true,
      })

      logger.flush()

      const stats = logger.getStats()
      expect(stats.toolCalls).toBe(1)
    })

    it("should log agent delegations", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: true })
      const sessionID = "test-session-2"

      logger.logAgentDelegation(sessionID, {
        fromAgent: "sisyphus",
        toAgent: "explore",
        task: "Find auth implementations",
        category: "quick",
        model: "google/gemini-3-flash",
      })

      logger.flush()

      const stats = logger.getStats()
      expect(stats.agentDelegations).toBe(1)
    })

    it("should log model switches", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: true })
      const sessionID = "test-session-3"

      logger.logModelSwitch(sessionID, {
        fromModel: "google/gemini-3-pro",
        toModel: "openai/gpt-5.2-codex",
        reason: "fallback",
        agent: "sisyphus",
      })

      logger.flush()

      const stats = logger.getStats()
      expect(stats.modelSwitches).toBe(1)
    })

    it("should log task executions", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: true })
      const sessionID = "test-session-4"

      logger.logTaskExecution(sessionID, {
        taskID: "bg_12345678",
        taskType: "background",
        status: "completed",
        duration: 5000,
        agent: "explore",
      })

      logger.flush()

      const stats = logger.getStats()
      expect(stats.taskExecutions).toBe(1)
    })

    it("should log errors", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: true })
      const sessionID = "test-session-5"

      logger.logError(sessionID, {
        errorType: "TimeoutError",
        message: "Request timeout",
        stack: "Error stack trace",
        context: { retryCount: 3 },
      })

      logger.flush()

      const stats = logger.getStats()
      expect(stats.errors).toBe(1)
    })

    it("should log session events", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: true })
      const sessionID = "test-session-6"

      logger.logSession(sessionID, {
        event: "created",
        duration: 0,
        messageCount: 1,
        toolCallCount: 0,
      })

      logger.flush()

      const stats = logger.getStats()
      expect(stats.sessions).toBe(1)
    })

    it("should return correct stats", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: true })
      const sessionID = "test-session-7"

      // 记录多种类型的日志
      logger.logToolCall(sessionID, {
        tool: "readFile",
        args: {},
        duration: 100,
        success: true,
      })

      logger.logAgentDelegation(sessionID, {
        fromAgent: "sisyphus",
        toAgent: "explore",
        task: "test",
        model: "gemini-3-flash",
      })

      logger.logModelSwitch(sessionID, {
        fromModel: "gemini-3-pro",
        toModel: "gpt-5.2",
        reason: "fallback",
        agent: "sisyphus",
      })

      logger.flush()

      const stats = logger.getStats()
      expect(stats.totalCalls).toBe(3)
      expect(stats.toolCalls).toBe(1)
      expect(stats.agentDelegations).toBe(1)
      expect(stats.modelSwitches).toBe(1)
    })

    it("should get recent logs", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: true })
      const sessionID = "test-session-8"

      // 记录多条日志
      for (let i = 0; i < 5; i++) {
        logger.logToolCall(sessionID, {
          tool: `tool-${i}`,
          args: {},
          duration: 100,
          success: true,
        })
      }

      logger.flush()

      const recentLogs = logger.getRecentLogs(3)
      expect(recentLogs.length).toBe(3)
    })

    it("should handle disabled logger", () => {
      const logger = createUsageLogger({ logFilePath: testLogPath, enabled: false })
      const sessionID = "test-session-9"

      logger.logToolCall(sessionID, {
        tool: "readFile",
        args: {},
        duration: 100,
        success: true,
      })

      logger.flush()

      const stats = logger.getStats()
      expect(stats.toolCalls).toBe(0)
    })
  })

  describe("getUsageLogger", () => {
    it("should return singleton instance", () => {
      const logger1 = getUsageLogger()
      const logger2 = getUsageLogger()
      expect(logger1).toBe(logger2)
    })
  })
})