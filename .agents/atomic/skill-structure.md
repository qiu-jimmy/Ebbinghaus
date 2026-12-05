# Skill 结构规范（atomic）

> **引用方式**：新建/调整 skill 时引用 `atomic/skill-structure.md`

## 标准目录结构

```
{skill}/
  ├── SKILL.md                    # 必选：入口文件
  └── reference/                  # 可选：详细文档
        ├── instructions.md       # 主执行说明（推荐）
        ├── conventions.md        # 约定规范（如有）
        ├── routing-rules.md      # 内部路由规则（如有子模式）
        ├── examples/             # 场景化配置/用法示例（如有）
        └── {sub-mode}/           # 子模式目录（如有）
```

## SKILL.md 规范

### YAML Front Matter（必选）

```yaml
---
name: skill-name
description: 一句话描述
---
```

仅包含 `name` 和 `description`，保持精简。

### 正文结构（推荐）

```markdown
# {skill-name}

## When to Use
- 触发条件1
- 触发条件2

## Inputs
- 必选输入
- 可选输入

## Outputs（如有）
- 产出1
- 产出2

## Instructions
执行前加载 `reference/instructions.md` 获取详细步骤。

**流程概述**：
1. 步骤1
2. 步骤2
...

## Step Completion Gate
- [ ] 进入下一步选项
- [ ] 暂不进入选项
```

### 约束

- 正文控制在 **≤50 行**
- 详细内容放 `reference/`
- **不放** Changelog（统一在 `.agents/CHANGELOG.md`）
- **不放** depends（依赖在执行时按需加载）

## reference/ 规范

| 文件 | 用途 | 何时需要 |
|------|------|---------|
| `instructions.md` | 主执行说明 | 流程 >3 步时 |
| `conventions.md` | 特定约定 | 有领域特有规则时 |
| `routing-rules.md` | 子模式路由 | 有 2+ 子模式时 |
| `examples/` | 场景示例 | 配置/用法多变时 |
| `{sub-mode}/` | 子模式详情 | 子模式流程复杂时 |

## 变更记录

skill 架构变更统一记录在 `.agents/CHANGELOG.md`，不在各 SKILL.md 中重复。
