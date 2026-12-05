---
name: code-change
description: 软件开发全流程：需求整理→方案设计→编码实施→测试验收。支持四步流程（大需求）、小需求、bugfix 三种模式。
---

# code-change

## When to Use

- 需求相关：做需求、需求设计、需求分析、整理需求
- 设计相关：方案设计、技术设计、架构设计
- 编码相关：做功能、改代码、实现 XX、开发 XX
- 测试相关：测试方案、验收测试、写测试用例
- Bug 修复：修复 bug、异常排查、问题定位

**简言之**：涉及"需求→设计→编码→测试"任一环节的任务，都由本 skill 完成。

## Inputs

- 用户原始诉求（必须）
- 可选：已有功能文档目录路径
- 可选：用户期望的模式（四步/小需求/bugfix）

## Instructions

**本 skill 根路径**（自仓库根目录）：`.agents/skills/code-change/`

1. 加载 `reference/routing-rules.md`，按其中格式输出**路由结果卡**，确定模式。
2. **立即进入对应模式的参考文档**，所有子流程细则（门禁、沉淀、例外等）**以该文档为准**；本 `SKILL.md` 不重复展开子流程。
   - **mode-feature** → `reference/mode-feature/overview.md`
   - **mode-small** → `reference/mode-small/instructions.md`
   - **mode-bugfix** → `reference/mode-bugfix/instructions.md`

## Step Completion Gate

- [ ] 已完成路由并进入正确模式的参考文档流程
- [ ] 已遵守**当前模式参考文档**中的阶段门禁与文档沉淀要求（若适用）
- [ ] 任务完成并归档
