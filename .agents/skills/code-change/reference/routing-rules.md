# 路由规则

> **何时查阅**：进入 code-change 后，首先加载本文件判断走哪个模式。

**路径**：下文 `reference/...`、`mode-feature/...` 等均相对于 skill 根目录 `.agents/skills/code-change/`。

## 路由判断流程

```mermaid
flowchart TD
    A[用户诉求] --> B{明确是 bug 修复?}
    B -->|是| C{复杂度检查}
    B -->|否| D{需求明确且范围清晰?}
    
    C -->|简单 bug| E[mode-bugfix]
    C -->|复杂/涉及重构| F[mode-feature]
    
    D -->|是,局部改动| G{复杂度检查}
    D -->|否,需要澄清| F
    
    G -->|简单| H[mode-small]
    G -->|中等/复杂| F
```

## 三种模式定义

### mode-feature（四步流程）

**适用场景**：
- 新增功能/较大调整/复杂问题
- 需求材料零散、验收不清晰
- 涉及多模块协同或核心流程重构
- 需要完整的"需求→方案→实施→验收"闭环

**进入条件**（任一满足）：
- 需求边界/验收不清且无法简单补齐
- 涉及 >5 模块协同
- 预计 >10 文件改动
- 需要引入新组件/中间件
- 涉及对外契约变化

**执行**：加载 `reference/mode-feature/overview.md`

### mode-small（小需求）

**适用场景**：
- 需求明确，范围清晰
- 影响范围局部，不需要新架构设计
- 可快速闭环验证

**进入条件**（全部满足）：
- 目标行为描述清晰
- 预计 <5 文件改动
- 不涉及对外契约破坏性变更
- 不需要架构设计

**执行**：加载 `reference/mode-small/instructions.md`

### mode-bugfix（bug 修复）

**适用场景**：
- 修复 bug/异常/回归
- 现象基本明确
- 主要目标是"恢复既有行为"

**进入条件**（全部满足）：
- 有复现路径或日志/报错证据
- 预期为局部修复
- 不需要重做需求/方案

**执行**：加载 `reference/mode-bugfix/instructions.md`

## 复杂度检查

路由时若存在则引用 `atomic/checks/complexity-check.md`（相对 skill 根）判断是否需要升级模式。

## 路由输出格式

```markdown
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔷 **当前流程**：代码变更

📌 **Skill**：`code-change`

**路由结果**：{mode-feature / mode-small / mode-bugfix}

## 📍 路由依据
- {依据1}
- {依据2}

## 下一步
- mode-feature：加载 `reference/mode-feature/overview.md`；**除非**用户已声明 `【跳过四步门禁】` / `一次性交付` / `mode-feature-fast`，否则**本轮仅执行 Step1**（禁止改业务代码），细则见该文件「mode-feature 首轮硬门禁」。
- mode-small：加载 `reference/mode-small/instructions.md`（落盘目录遵守 `reference/mode-feature/shared/doc-sedimentation.md` §0～§1，产出文件以该模式说明为准）
- mode-bugfix：加载 `reference/mode-bugfix/instructions.md`（同上）
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```
