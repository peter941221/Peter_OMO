import { z } from "zod"

export const UsageLoggingConfigSchema = z.object({
  /** Enable usage logging (default: true) */
  enabled: z.boolean().optional(),
  /** Log file path (default: omo-usage.log in project directory) */
  log_file_path: z.string().optional(),
  /** Log tool calls (default: true) */
  log_tool_calls: z.boolean().optional(),
  /** Log agent delegations (default: true) */
  log_agent_delegations: z.boolean().optional(),
  /** Log model switches (default: true) */
  log_model_switches: z.boolean().optional(),
  /** Log task executions (default: true) */
  log_task_executions: z.boolean().optional(),
  /** Log errors (default: true) */
  log_errors: z.boolean().optional(),
  /** Log session events (default: true) */
  log_sessions: z.boolean().optional(),
  /** Log file changes (default: true) */
  log_file_changes: z.boolean().optional(),
  /** Flush interval in milliseconds (default: 30000) */
  flush_interval_ms: z.number().optional(),
  /** Maximum buffer size before forced flush (default: 100) */
  max_buffer_size: z.number().optional(),
})

export type UsageLoggingConfig = z.infer<typeof UsageLoggingConfigSchema>
