# Shell 执行安全约束

> **何时加载**：执行 shell 命令前

## 禁止执行的命令类型

| 类型 | 示例 | 风险 |
|------|------|------|
| 交互式命令 | `read`, `vim`, `nano` | 等待输入卡死 |
| 分页器 | `less`, `more`, `git log`(默认) | 等待翻页卡死 |
| 无超时长任务 | `sleep 9999`, `tail -f` | 无限等待 |
| 需确认命令 | `rm -i`, `apt install`(无 -y) | 等待确认卡死 |

## 跨平台规避方案

### Git 命令

| 平台 | 禁用分页器 | 禁用交互提示 |
|------|-----------|-------------|
| **Bash** | `git -c core.pager=cat` 或 `GIT_PAGER=cat` | `GIT_TERMINAL_PROMPT=0` |
| **PowerShell** | `git -c core.pager=cat` 或 `$env:GIT_PAGER="cat"` | `$env:GIT_TERMINAL_PROMPT="0"` |

### 常见命令规避

| 风险命令 | Bash 规避 | PowerShell 规避 |
|----------|-----------|-----------------|
| `git log` | `git log --no-pager` 或 `git -c core.pager=cat log` | 同左 |
| `git diff` | `git diff --no-pager` 或 `git -c core.pager=cat diff` | 同左 |
| `less/more` | 改用 `cat` | 改用 `Get-Content` |
| `rm -i` | `rm -f`（谨慎）或 `yes \| rm -i` | `Remove-Item -Force` |
| `apt install` | `apt install -y` | N/A |
| `npm install` | 默认非交互 | 默认非交互 |

### 长任务处理

| 平台 | 超时方案 |
|------|----------|
| **Bash** | `timeout 30 {command}` |
| **PowerShell** | `Start-Process {command} -Wait -Timeout 30` 或使用 Job |

### 后台任务

| 平台 | 后台执行 |
|------|----------|
| **Bash** | `{command} &` 或 `nohup {command} &` |
| **PowerShell** | `Start-Process {command}` 或 `Start-Job { {command} }` |

## 执行前检查清单

- [ ] 命令是否会等待用户输入？
- [ ] 命令是否使用分页器？
- [ ] 命令执行时间是否可预估？
- [ ] 是否需要设置超时？
