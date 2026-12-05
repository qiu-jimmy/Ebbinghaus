# 代码走读执行步骤

> **何时查阅**：执行代码走读时加载本文件

## 公共约定

引用 `atomic/workflows/change-workstyle.md`

## 0) 走读类型选择（A/B）

- **类型 A：分支对比走读**：对比"源分支 -> 目标分支"，适合合并前审查
- **类型 B：合并记录走读**：基于某个 merge commit 回顾引入的变更，适合问题回溯

默认策略：
- 用户未指定：默认类型 A
- 用户提供 commit hash：按类型 B

## 1) 保护用户工作区（强制）

- **类型 A**：必须使用 `git worktree` 在临时目录走读
  - 临时目录：`.code-review-temp/worktree-{时间戳}/`
  - 结束必须清理 worktree
- **类型 B**：基于 Git 历史读取（`git show`/`git diff`），不切分支

## 2) 走读范围确认（强制）

类型 A（分支对比）默认走读"源分支相对目标分支的全部差异"：
- 推荐：`$(git merge-base {target} {source})..{source}`
- 若提交数少但差异文件异常多：提醒用户可能存在历史分叉

## 3) 冲突预检（强制）

发现冲突风险：必须停止，列出冲突文件清单

## 4) 深入走读分析（强制）

**不得只看 diff 行**，必须扩散到：
- 调用链/依赖/数据流
- 错误传播/并发安全/资源管理

每个变更文件覆盖：
- 功能完整性
- 错误处理与边界条件
- 性能影响
- 安全性
- 依赖影响
- 测试与可验证性

领域联动：
- 代码风格：`atomic/conventions/coding-conventions.md`
- 配置变更：`config-change`
- Proto 变更：`proto-update`
- 微服务影响：`atomic/docs/release-notes.md`

## 5) 输出走读报告（强制）

- 按优先级分级：高风险 / 中风险 / 低风险
- 每条问题包含：证据、问题描述、原因、修复建议、影响面
- **禁止使用 HTML**
- 若"无问题"：说明已覆盖的检查维度

## 6) 可选落盘

路径：`docs/合并走读/{YYYY-MM-DD}/`

文件命名（跨平台）：
- 分支对比：`{源分支}-to-{目标分支}_{修改简述}.md`
- 合并记录：`merge-{hash前7位}_{修改简述}.md`

## 7) 走读命令

根据用户终端环境加载对应命令：
- **macOS/Linux**：`reference/commands/bash.md`
- **Windows**：`reference/commands/powershell.md`
