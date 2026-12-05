---
name: proto-update
description: Proto 变更流程（自包含）：变更评估→兼容性策略→生成代码→验证→文档与回滚。
---

# proto-update

## When to Use

- 需要修改 `.proto`（字段/消息/服务/RPC 方法等）

## Inputs

- 变更意图（必须）
- 可选：调用方/版本策略/是否允许破坏性变更

## Outputs

- 变更清单（新增/兼容/破坏性）
- 生成代码步骤
- 验证方式与结果

## Instructions

执行前加载 `reference/instructions.md` 获取详细步骤。

**流程概述**（5 步）：
1. 分析变更影响
2. 更新 Proto 定义
3. 生成代码
4. 同步业务代码
5. 更新微服务与日志

## Step Completion Gate

- [ ] 确认合并/应用该 proto 变更
- [ ] 暂不应用，先调整兼容性方案
