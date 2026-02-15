# Usage Logging 功能说明

## 概述

Usage Logging 功能用于记录 OPENCODE 运行时的完整日志，包括：
- 工具调用 (tool_call)
- 代理委托 (agent_delegation)
- 模型切换 (model_switch)
- 任务执行 (task_execution)
- 错误 (error)
- 会话事件 (session)
- 文件变更 (file_change)

## 配置

在 `oh-my-opencode.json` 或 `.opencode/oh-my-opencode.json` 中添加 `usage_logging` 配置：

```json
{
  "usage_logging": {
    "enabled": true,
    "log_file_path": "omo-usage.log",
    "log_tool_calls": true,
    "log_agent_delegations": true,
    "log_model_switches": true,
    "log_task_executions": true,
    "log_errors": true,
    "log_sessions": true,
    "log_file_changes": true,
    "flush_interval_ms": 30000,
    "max_buffer_size": 100
  }
}
```

### 配置选项

| 选项 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| enabled | boolean | true | 是否启用日志记录 |
| log_file_path | string | "omo-usage.log" | 日志文件路径（相对于项目目录） |
| log_tool_calls | boolean | true | 是否记录工具调用 |
| log_agent_delegations | boolean | true | 是否记录代理委托 |
| log_model_switches | boolean | true | 是否记录模型切换 |
| log_task_executions | boolean | true | 是否记录任务执行 |
| log_errors | boolean | true | 是否记录错误 |
| log_sessions | boolean | true | 是否记录会话事件 |
| log_file_changes | boolean | true | 是否记录文件变更 |
| flush_interval_ms | number | 30000 | 刷新间隔（毫秒） |
| max_buffer_size | number | 100 | 最大缓冲区大小 |

## 日志格式

日志以 JSON Lines 格式存储，每行一个 JSON 对象：

```json
{"timestamp":"2024-01-01T12:00:00.000Z","type":"agent_delegation","sessionID":"ses_abc123","data":{"fromAgent":"user","toAgent":"explore","task":"Find auth patterns","category":"subagent","model":"unknown","mode":"background"}}
```

### 日志类型

#### agent_delegation
- fromAgent: 发起委托的代理
- toAgent: 被委托的代理
- task: 任务描述
- category: 类别
- model: 使用的模型
- mode: foreground | background

#### task_execution
- taskID: 任务 ID
- taskType: background | foreground | subagent
- status: pending | running | completed | failed | cancelled
- duration: 执行时长（毫秒）
- agent: 代理名称
- error: 错误信息（如有）

#### error
- errorType: 错误类型
- message: 错误消息
- stack: 错误堆栈
- context: 上下文信息

## 查看日志

### 使用命令行

```bash
# 查看最近的 100 行日志
tail -n 100 omo-usage.log

# 查看错误日志
grep '"type":"error"' omo-usage.log

# 查看代理委托日志
grep '"type":"agent_delegation"' omo-usage.log

# 统计各类日志数量
grep -o '"type":"[^"]*"' omo-usage.log | sort | uniq -c
```

### 使用 Python 脚本分析

```python
import json

def parse_log(filepath):
    with open(filepath, 'r') as f:
        for line in f:
            yield json.loads(line)

# 获取统计信息
stats = {
    'total': 0,
    'tool_calls': 0,
    'agent_delegations': 0,
    'errors': 0,
}

for entry in parse_log('omo-usage.log'):
    stats['total'] += 1
    stats[entry['type']] = stats.get(entry['type'], 0) + 1

print(stats)
```

## 用途

1. **调试**：分析错误发生的原因和上下文
2. **优化**：了解代理委托模式，优化提示词
3. **监控**：跟踪任务执行时长和成功率
4. **学习**：了解代理的工作方式

## 注意事项

- 日志默认存储在项目目录的 `omo-usage.log` 文件
- 敏感信息（密码、token等）会被自动过滤
- 错误日志会立即刷新到磁盘，确保不丢失
- 缓冲区满时会自动刷新
