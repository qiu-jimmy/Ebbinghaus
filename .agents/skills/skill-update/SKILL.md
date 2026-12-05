---
name: skill-update
description: Skills 架构维护流程：新增/调整/删除 skills 或 atomic 组件，保持架构一致性。
---

# skill-update

## When to Use

- 用户要新增/调整/删除 workspace 的 skills 或 atomic 组件
- 需要重构 skills 架构或调整引用关系

## Inputs

- 变更目的（必须）
- 可选：要修改的 skill/atomic 列表

## Outputs

- 变更清单（新增/修改/删除）
- 自检结果

## Instructions

执行前加载 `reference/instructions.md` 获取详细步骤。

**流程概述**（5 步）：
1. 变更识别
2. 影响分析
3. 方案确认（门禁）
4. 实施
5. 验证与记录

## Step Completion Gate

- [ ] 确认应用变更
- [ ] 暂不应用，继续调整方案
